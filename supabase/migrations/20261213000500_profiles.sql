-- Include email users who registered before classroom installation.
insert into public.profiles(id,email,display_name)
select id,email,left(coalesce(nullif(trim(raw_user_meta_data->>'display_name'),''),'Student'),64)
from auth.users where email is not null
on conflict (id) do nothing;
insert into public.user_settings(user_id)
select id from public.profiles on conflict(user_id) do nothing;
notify pgrst, 'reload schema';
