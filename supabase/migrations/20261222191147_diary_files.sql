--IDEMPOTENT
-- Diary attachments (images and files in notes). Private: each account reads and
-- writes only the folder named after its own user id.

insert into storage.buckets (id, name, public, file_size_limit)
values ('diary-files', 'diary-files', false, 52428800)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit;

drop policy if exists "Users read own diary files" on storage.objects;
create policy "Users read own diary files"
  on storage.objects for select to authenticated
  using (bucket_id = 'diary-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users upload own diary files" on storage.objects;
create policy "Users upload own diary files"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'diary-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users update own diary files" on storage.objects;
create policy "Users update own diary files"
  on storage.objects for update to authenticated
  using (bucket_id = 'diary-files' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'diary-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users delete own diary files" on storage.objects;
create policy "Users delete own diary files"
  on storage.objects for delete to authenticated
  using (bucket_id = 'diary-files' and (storage.foldername(name))[1] = auth.uid()::text);
