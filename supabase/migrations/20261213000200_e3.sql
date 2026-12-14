-- Supersede only the policies named by the original setup script.
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Service role can insert profiles" ON public.profiles;
DROP POLICY IF EXISTS "Classrooms are viewable by everyone" ON public.classrooms;
DROP POLICY IF EXISTS "Teachers can update their classrooms" ON public.classrooms;
DROP POLICY IF EXISTS "Teachers can create classrooms" ON public.classrooms;
DROP POLICY IF EXISTS "Sessions are viewable by everyone" ON public.sessions;
DROP POLICY IF EXISTS "Teachers can manage their sessions" ON public.sessions;
DROP POLICY IF EXISTS "Users can view their own attendance" ON public.attendance;
DROP POLICY IF EXISTS "Teachers can view session attendance" ON public.attendance;
DROP POLICY IF EXISTS "System can insert attendance" ON public.attendance;
DROP POLICY IF EXISTS "System can update attendance" ON public.attendance;
DROP POLICY IF EXISTS "Chat messages are viewable by classroom participants" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can insert their own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can delete their own messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Slides are viewable by classroom participants" ON public.whiteboard_slides;
DROP POLICY IF EXISTS "Teachers can manage slides" ON public.whiteboard_slides;
DROP POLICY IF EXISTS "Participants are viewable by classroom members" ON public.classroom_participants;
DROP POLICY IF EXISTS "Users can join classrooms" ON public.classroom_participants;
DROP POLICY IF EXISTS "Users can leave classrooms" ON public.classroom_participants;
DROP POLICY IF EXISTS "Hand raises are viewable by classroom participants" ON public.hand_raises;
DROP POLICY IF EXISTS "Users can raise their own hand" ON public.hand_raises;
DROP POLICY IF EXISTS "Users can lower their own hand" ON public.hand_raises;
DROP POLICY IF EXISTS "Teachers can acknowledge hand raises" ON public.hand_raises;
DROP POLICY IF EXISTS "Users can view their own settings" ON public.user_settings;
DROP POLICY IF EXISTS "Users can update their own settings" ON public.user_settings;
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Analytics are viewable by admins and teachers" ON public.analytics;
DROP POLICY IF EXISTS "System can insert analytics" ON public.analytics;
alter function public.handle_new_user() set search_path='';
revoke execute on function public.handle_new_user() from public,anon,authenticated;
alter table public.sessions add column deck text[] not null default '{}',
 add column slide integer not null default 1;
create table public.e3_presence(
 session_id uuid references public.sessions on delete cascade,
 user_id uuid references public.profiles on delete cascade,
 name text not null, seat smallint check(seat between 0 and 11),
 hand boolean not null default false, color text not null default '#006c65',
 voice boolean not null default false, silenced boolean not null default false,
 seen timestamptz not null default now(), primary key(session_id,user_id),
 unique(session_id,seat)
);
alter table public.e3_presence enable row level security;
create index e3_recent on public.chat_messages(session_id,created_at desc);
create schema if not exists campus_private;
revoke all on schema campus_private from public;
grant usage on schema campus_private to authenticated;
create function campus_private.teaches(room uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.classrooms c join public.profiles p on p.id=c.teacher_id
 where c.id=room and c.is_active and p.id=auth.uid() and p.role in ('teacher','admin'))
$$;
create function campus_private.member_of(room uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select campus_private.teaches(room) or exists(select 1 from public.classroom_participants m
 join public.classrooms c on c.id=m.classroom_id where c.id=room and c.is_active and m.user_id=auth.uid())
$$;
create function campus_private.in_session(sid uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.sessions s where s.id=sid and s.status='active' and campus_private.member_of(s.classroom_id))
$$;
revoke all on all functions in schema campus_private from public,anon;
grant execute on all functions in schema campus_private to authenticated;
revoke all on public.profiles,public.classrooms,public.classroom_participants,public.sessions,
 public.e3_presence,public.attendance,public.chat_messages,public.user_settings,
 public.notifications,public.analytics,public.hand_raises,public.whiteboard_slides from public,anon,authenticated;
grant select on public.profiles,public.classrooms,public.classroom_participants,public.sessions,
 public.e3_presence,public.attendance,public.chat_messages,public.user_settings,
 public.notifications,public.whiteboard_slides to authenticated;
grant update(display_name,bio) on public.profiles to authenticated;
grant update(settings) on public.user_settings to authenticated;
grant update(read) on public.notifications to authenticated;
create policy own_profile on public.profiles for all to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy own_preferences on public.user_settings for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy own_alerts on public.notifications for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy rooms on public.classrooms for select to authenticated using(campus_private.member_of(id));
create policy roster on public.classroom_participants for select to authenticated using(user_id=auth.uid() or campus_private.teaches(classroom_id));
create policy schedule on public.sessions for select to authenticated using(campus_private.member_of(classroom_id));
create policy records on public.attendance for select to authenticated using(user_id=auth.uid() or exists(
 select 1 from public.sessions s where s.id=session_id and campus_private.teaches(s.classroom_id)));
create policy classmates on public.e3_presence for select to authenticated using(campus_private.in_session(session_id));
create policy messages on public.chat_messages for select to authenticated using(message_type='text' and not is_deleted
 and campus_private.in_session(session_id) and exists(select 1 from public.sessions s where s.id=session_id and s.classroom_id=chat_messages.classroom_id));
create policy materials on public.whiteboard_slides for select to authenticated using(campus_private.member_of(classroom_id)
 and (session_id is null or exists(select 1 from public.sessions s where s.id=session_id and s.classroom_id=whiteboard_slides.classroom_id)));

-- Serialize seat claims and lecture transitions on the session row.
create function public.e3_action(sid uuid, op text, arg text default '') returns void
language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid();
 s public.sessions%rowtype;
 manager boolean;
begin
 select * into s from public.sessions where id=sid and campus_private.member_of(classroom_id) for update;
 if not found then raise exception 'No classroom access'; end if;
 manager:=campus_private.teaches(s.classroom_id) and uid=s.teacher_id;
 if op='start' and manager and s.status='scheduled' then
   update public.sessions set actual_start=now(),status='active' where id=sid;
   return;
 end if;
 if s.status is distinct from 'active' then raise exception 'Lecture is not active'; end if;
 if op='end' and manager then
   update public.sessions set actual_end=now(),status='completed' where id=sid;
   update public.attendance set left_at=now() where session_id=sid and left_at is null;
   delete from public.e3_presence where session_id=sid;
   return;
 elsif op='deck' and manager and length(arg) between 1 and 12000 then
   update public.sessions set deck=string_to_array(arg,E'\n---\n'),slide=1 where id=sid;
   return;
 elsif op='slide' and manager then
   if arg::integer not between 1 and cardinality(s.deck) then raise exception 'Invalid slide'; end if;
   update public.sessions set slide=arg::integer where id=sid;
   return;
 elsif op='mute' and manager then
   update public.e3_presence set voice=false,silenced=not silenced where session_id=sid and user_id=arg::uuid;
   return;
 end if;
 update public.e3_presence set seat=null,voice=false,hand=false where session_id=sid
 and seen<now()-interval '60 seconds' and (seat is not null or voice or hand);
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
   update public.e3_presence set seat=null,voice=false,hand=false,seen=now()-interval '61 seconds' where session_id=sid and user_id=uid;
   update public.attendance set left_at=now() where session_id=sid and user_id=uid;
 when 'seat' then update public.e3_presence set seat=nullif(arg,'')::smallint where session_id=sid and user_id=uid;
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

-- Sender is bound to topic by RLS. Never derive identity from the event body.
create policy e3_receive on realtime.messages for select to authenticated using(
 extension='broadcast' and exists(select 1 from public.e3_presence p
 where realtime.topic()='e3:'||p.session_id::text||':'||p.user_id::text));
create policy e3_send on realtime.messages for insert to authenticated with check(
 extension='broadcast' and exists(select 1 from public.e3_presence p where p.user_id=auth.uid()
 and realtime.topic()='e3:'||p.session_id::text||':'||p.user_id::text));
do $$ declare t text;
begin
 foreach t in array array['sessions','e3_presence','chat_messages'] loop
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
 execute format('alter publication supabase_realtime add table public.%I',t);
 end if;
 end loop;
end $$;
