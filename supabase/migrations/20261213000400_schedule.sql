create function public.schedule_lecture(room uuid,topic text,starts timestamptz) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not campus_private.teaches(room) or starts is null or length(trim(coalesce(topic,''))) not between 1 and 120 then
   raise exception 'Check classroom assignment, title and date';
 end if;
 insert into public.sessions(classroom_id,teacher_id,title,scheduled_start)
 values(room,auth.uid(),trim(topic),starts) returning id into result;
 return result;
end $$;
revoke all on function public.schedule_lecture(uuid,text,timestamptz) from public,anon;
grant execute on function public.schedule_lecture(uuid,text,timestamptz) to authenticated;