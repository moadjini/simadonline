-- Run in an isolated local Supabase database as postgres. Rolls back all fixtures.
begin;
insert into auth.users (id,email,raw_user_meta_data)
select ('10000000-0000-4000-8000-00000000000'||i)::uuid,'e3-test-'||i||'@example.invalid','{}'::jsonb
from generate_series(1,4) i;
update public.profiles set role='teacher' where id='10000000-0000-4000-8000-000000000001';
update public.profiles set role='admin' where id='10000000-0000-4000-8000-000000000004';
insert into public.classrooms(id,name,teacher_id) values
('20000000-0000-4000-8000-000000000001','E-3','10000000-0000-4000-8000-000000000001');
insert into public.classroom_participants(classroom_id,user_id)
select '20000000-0000-4000-8000-000000000001',('10000000-0000-4000-8000-00000000000'||i)::uuid
from generate_series(2,3) i;
insert into public.sessions(id,classroom_id,teacher_id,title) values
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Test');
do $$ begin
 if has_function_privilege('anon','public.e3_action(uuid,text,text)','execute') or
 has_table_privilege('anon','public.sessions','select') or
 has_column_privilege('authenticated','public.profiles','role','update') or
 has_table_privilege('authenticated','public.attendance','insert') then raise exception 'Unexpected grant'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
select public.e3_action('30000000-0000-4000-8000-000000000001','start');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
select public.e3_action('30000000-0000-4000-8000-000000000001','join');
select public.e3_action('30000000-0000-4000-8000-000000000001','enter');
select public.e3_action('30000000-0000-4000-8000-000000000001','seat','0');
do $$ begin
 begin
   perform public.e3_action('30000000-0000-4000-8000-000000000001','end');
   raise exception 'Student could end lecture';
 exception when raise_exception then if sqlerrm<>'Operation denied' then raise; end if; end;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
select public.e3_action('30000000-0000-4000-8000-000000000001','join');
select public.e3_action('30000000-0000-4000-8000-000000000001','enter');
do $$ begin
 begin
   perform public.e3_action('30000000-0000-4000-8000-000000000001','seat','0');
   raise exception 'Seat collision';
 exception when unique_violation then null; end;
 if (select count(*) from public.attendance)<>1 then raise exception 'Unexpected student attendance visibility';end if;
end $$;
select public.e3_action('30000000-0000-4000-8000-000000000001','claim');
select public.e3_action('30000000-0000-4000-8000-000000000001','deck',E'First\n---\nSecond');
select public.e3_action('30000000-0000-4000-8000-000000000001','slide','2');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
select public.e3_action('30000000-0000-4000-8000-000000000001','seat','');
do $$ begin
 if (select slide from public.sessions limit 1)<>2 then raise exception 'Wrong page'; end if;
 begin
   perform public.e3_action('30000000-0000-4000-8000-000000000001','claim');
   raise exception 'Conflicting presenter accepted';
 exception when raise_exception then if sqlerrm<>'The board is already in use' then raise; end if; end;
 begin
   perform public.e3_action('30000000-0000-4000-8000-000000000001','deck','Bad deck');
   raise exception 'Unauthorized presenter accepted';
 exception when raise_exception then if sqlerrm<>'Operation denied' then raise; end if; end;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
select public.e3_action('30000000-0000-4000-8000-000000000001','release');
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
select public.e3_action('30000000-0000-4000-8000-000000000001','claim');
select public.e3_action('30000000-0000-4000-8000-000000000001','campus');
do $$ begin
 if exists(select from public.e3_presence where presenting) then raise exception 'Presenter stuck'; end if;
end $$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
do $$ begin
 if exists(select from public.sessions where id='30000000-0000-4000-8000-000000000001') then raise exception 'Unassigned admin could access classroom';end if;
end $$;
rollback;
