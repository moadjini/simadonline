-- Private rasterized lecture slides. No public URLs or original PDF files.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('e3-slides','e3-slides',false,3145728,array['image/jpeg']);
create policy e3_slide_read on storage.objects for select to authenticated using (
 bucket_id='e3-slides' and exists(
 select 1 from public.sessions s where s.id::text=(storage.foldername(storage.objects.name))[1]
 and s.status='active' and campus_private.member_of(s.classroom_id))
);
create policy e3_slide_write on storage.objects for insert to authenticated with check (
 bucket_id='e3-slides' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$' and exists(
 select 1 from public.sessions s where s.id::text=(storage.foldername(storage.objects.name))[1]
 and s.status='active' and s.teacher_id=auth.uid() and campus_private.teaches(s.classroom_id))
);