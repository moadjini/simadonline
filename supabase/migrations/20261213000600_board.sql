-- Apply once to an existing E-3 database. The original session lock serializes claims.
alter table public.e3_presence add column inside boolean not null default false,
 add column presenting boolean not null default false,
 add constraint e3_presenter_location check (not presenting or (inside and seat is null));
create unique index e3_one_presenter on public.e3_presence(session_id) where presenting;
create or replace function public.e3_action(sid uuid, op text, arg text default '') returns void
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 s public.sessions%rowtype;
 manager boolean;
 owns_board boolean;
begin
 select * into s from public.sessions where id=sid and campus_private.member_of(classroom_id) for update;
 if not found then raise exception 'No classroom access'; end if;
 manager:=campus_private.teaches(s.classroom_id) and uid=s.teacher_id;
 if op='start' and manager and s.status='scheduled' then
   update public.sessions set actual_start=now(),status='active' where id=sid;
   return;
 end if;
 if s.status is distinct from 'active' then raise exception 'Lecture is not active'; end if;
 select exists(select 1 from public.e3_presence where session_id=sid and user_id=uid and presenting and inside
       and seen>=now()-interval '60 seconds') into owns_board;
 if op='end' and manager then
   update public.sessions set actual_end=now(),status='completed' where id=sid;
   update public.attendance set left_at=now() where session_id=sid and left_at is null;
   delete from public.e3_presence where session_id=sid;
   return;
 elsif op='deck' and owns_board and length(arg) between 1 and 12000 then
   update public.sessions set deck=string_to_array(arg,E'\n---\n'),slide=1 where id=sid;
   return;
 elsif op='slide' and owns_board then
   if arg::integer not between 1 and cardinality(s.deck) then raise exception 'Invalid slide'; end if;
   update public.sessions set slide=arg::integer where id=sid;
   return;
 elsif op='mute' and manager then
   update public.e3_presence set voice=false,silenced=not silenced where session_id=sid and user_id=arg::uuid;
   return;
 end if;
 update public.e3_presence set seat=null,voice=false,hand=false,presenting=false,inside=false where session_id=sid
 and seen<now()-interval '60 seconds' and (seat is not null or voice or hand or presenting or inside);
 if op='join' then
   insert into public.e3_presence(session_id,user_id,name)
   select sid,uid,left(display_name,36) from public.profiles where id=uid
   on conflict(session_id,user_id) do update set seen=now(),voice=false,name=excluded.name;
   insert into public.attendance(session_id,user_id) values(sid,uid)
   on conflict(session_id,user_id) do update set left_at=null;
   return;
 end if;
 if not exists(select 1 from public.e3_presence where session_id=sid and user_id=uid and seen>=now()-interval '60 seconds') then
   raise exception 'Rejoin the lecture';
 end if;
 case op
 when 'pulse' then update public.e3_presence set seen=now() where session_id=sid and user_id=uid;
 when 'leave' then
   update public.e3_presence set seat=null,voice=false,hand=false,presenting=false,inside=false,seen=now()-interval '61 seconds' where session_id=sid and user_id=uid;
   update public.attendance set left_at=now() where session_id=sid and user_id=uid;
 when 'campus','enter' then
   update public.e3_presence set inside=(op='enter'),seat=null,presenting=false,voice=false,hand=false
     where session_id=sid and user_id=uid;
 when 'claim' then
   if not exists(select 1 from public.e3_presence where user_id=uid and session_id=sid and inside and seat is null) then
     raise exception 'Enter the room and stand up first';
   end if;
   if exists(select 1 from public.e3_presence where session_id=sid and presenting and user_id<>uid) then
     raise exception 'The board is already in use';
   end if;
   update public.e3_presence set presenting=true,hand=false where user_id=uid and session_id=sid;
 when 'release' then
   update public.e3_presence set presenting=false where session_id=sid and user_id=uid;
 when 'seat' then
   if not exists(select 1 from public.e3_presence where user_id=uid and session_id=sid and inside and not presenting) then
     raise exception 'Enter the room and disconnect from the board first';
   end if;
   update public.e3_presence set seat=nullif(arg,'')::smallint where session_id=sid and user_id=uid;
 when 'hand' then update public.e3_presence set hand=arg::boolean where session_id=sid and user_id=uid;
 when 'voice' then
   update public.e3_presence set voice=arg::boolean where session_id=sid and user_id=uid and not silenced;
   if not found then raise exception 'Microphone disabled by lecturer'; end if;
 when 'color' then
   if arg !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Invalid color'; end if;
   update public.e3_presence set color=arg where session_id=sid and user_id=uid;
   update public.user_settings set settings=jsonb_set(settings,'{shirt}',to_jsonb(arg)) where user_id=uid;
 when 'chat' then
   if length(btrim(arg)) not between 1 and 500 or exists(select 1 from public.chat_messages
    where session_id=sid and user_id=uid and created_at>now()-interval '1 second') then raise exception 'Wait a moment before sending another message'; end if;
   insert into public.chat_messages(session_id,classroom_id,user_id,message) values(sid,s.classroom_id,uid,btrim(arg));
 else raise exception 'Operation denied';
 end case;
end
$$;
revoke all on function public.e3_action(uuid,text,text) from public,anon;
grant execute on function public.e3_action(uuid,text,text) to authenticated;


drop policy if exists e3_slide_write on storage.objects;
create policy e3_slide_write on storage.objects for insert to authenticated with check (
 bucket_id='e3-slides' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$' and exists(
 select 1 from public.e3_presence p where p.session_id::text=(storage.foldername(storage.objects.name))[1]
 and p.user_id=auth.uid() and p.inside and p.presenting and p.seen>=now()-interval '60 seconds'
 and campus_private.in_session(p.session_id))
);
notify pgrst, 'reload schema';
