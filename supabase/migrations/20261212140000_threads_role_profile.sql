--IDEMPOTENT
-- Role profile: description, photo, and archive. The on/off switch stays separate.
-- Archiving turns the role off and hides it from the main list.

alter table public.threads_roles
  add column if not exists description text,
  add column if not exists image_path text,
  add column if not exists archived boolean not null default false;

do $$ begin
  alter table public.threads_roles
    add constraint threads_roles_description_length
    check (description is null or char_length(description) <= 2000);
exception
  when duplicate_object then null;
end $$;

comment on column public.threads_roles.description is
  'Optional note about what this role is for.';
comment on column public.threads_roles.image_path is
  'Storage path in the role-images bucket ({role_id}/{file}.jpg); null = no photo.';
comment on column public.threads_roles.archived is
  'Hidden from the main role list. Archived roles are also off.';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('role-images', 'role-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read role images" on storage.objects;
create policy "Public read role images"
  on storage.objects
  for select
  to public
  using (bucket_id = 'role-images');

drop policy if exists "Authenticated upload role images" on storage.objects;
create policy "Authenticated upload role images"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'role-images');

drop policy if exists "Authenticated update role images" on storage.objects;
create policy "Authenticated update role images"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'role-images')
  with check (bucket_id = 'role-images');

drop policy if exists "Authenticated delete role images" on storage.objects;
create policy "Authenticated delete role images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'role-images');

create or replace function public.threads_save_role(
  p_id uuid,
  p_name text,
  p_description text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_name, ''));
  about text := nullif(btrim(coalesce(p_description, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed) = 0 then
    raise exception 'A role name must contain text';
  end if;
  if char_length(trimmed) > 200 then
    raise exception 'A role name must be at most 200 characters';
  end if;
  if about is not null and char_length(about) > 2000 then
    raise exception 'A description must be at most 2000 characters';
  end if;
  update public.threads_roles
  set name = trimmed,
      description = about
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Role not found';
  end if;
exception
  when unique_violation then
    raise exception 'You already have a role with that name';
end;
$$;

create or replace function public.threads_set_role_image(p_id uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  update public.threads_roles
  set image_path = nullif(btrim(coalesce(p_path, '')), '')
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Role not found';
  end if;
end;
$$;

create or replace function public.threads_set_role_archived(p_id uuid, p_archived boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  update public.threads_roles
  set archived = p_archived,
      active = case when p_archived then false else active end
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Role not found';
  end if;
end;
$$;

revoke all on function public.threads_save_role(uuid, text, text) from public;
revoke all on function public.threads_set_role_image(uuid, text) from public;
revoke all on function public.threads_set_role_archived(uuid, boolean) from public;

grant execute on function public.threads_save_role(uuid, text, text) to authenticated;
grant execute on function public.threads_set_role_image(uuid, text) to authenticated;
grant execute on function public.threads_set_role_archived(uuid, boolean) to authenticated;
