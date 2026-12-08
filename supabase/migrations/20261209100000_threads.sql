--IDEMPOTENT
-- Threads: per-account roles, threads, role links, and plain-text log entries.
-- A thread keeps its parent forever. A role cannot be deleted while a thread uses it.
-- A thread cannot be deleted while it has children. Log entries cannot be deleted.

create table if not exists public.threads_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  constraint threads_roles_name_text check (char_length(btrim(name)) > 0),
  constraint threads_roles_name_length check (char_length(name) <= 200)
);

create unique index if not exists threads_roles_user_name_idx
  on public.threads_roles (user_id, lower(name));

create table if not exists public.threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  parent_id uuid references public.threads (id) on delete restrict,
  name text not null,
  status text not null default 'doing',
  touched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint threads_name_text check (char_length(btrim(name)) > 0),
  constraint threads_name_length check (char_length(name) <= 200),
  constraint threads_status check (status in ('doing', 'waiting', 'blocked', 'done')),
  constraint threads_parent_not_self check (parent_id is null or parent_id <> id)
);

create index if not exists threads_user_touched_idx
  on public.threads (user_id, touched_at desc);

create index if not exists threads_parent_idx
  on public.threads (parent_id);

create table if not exists public.threads_role_links (
  thread_id uuid not null references public.threads (id) on delete cascade,
  role_id uuid not null references public.threads_roles (id) on delete restrict,
  primary key (thread_id, role_id)
);

create index if not exists threads_role_links_role_idx
  on public.threads_role_links (role_id);

create table if not exists public.threads_entries (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint threads_entries_body_text check (char_length(btrim(body)) > 0),
  constraint threads_entries_body_length check (char_length(body) <= 5000)
);

create index if not exists threads_entries_thread_saved_idx
  on public.threads_entries (thread_id, updated_at desc);

alter table public.threads_roles enable row level security;
alter table public.threads enable row level security;
alter table public.threads_role_links enable row level security;
alter table public.threads_entries enable row level security;

drop policy if exists "Users read own threads roles" on public.threads_roles;
create policy "Users read own threads roles"
  on public.threads_roles
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users read own threads" on public.threads;
create policy "Users read own threads"
  on public.threads
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users read own thread role links" on public.threads_role_links;
create policy "Users read own thread role links"
  on public.threads_role_links
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.threads thread
      where thread.id = thread_id
        and thread.user_id = auth.uid()
    )
  );

drop policy if exists "Users read own thread entries" on public.threads_entries;
create policy "Users read own thread entries"
  on public.threads_entries
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.threads thread
      where thread.id = thread_id
        and thread.user_id = auth.uid()
    )
  );

create or replace function public.threads_guard_thread()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    if new.parent_id is distinct from old.parent_id then
      raise exception 'The parent of a thread cannot change';
    end if;
    if new.user_id is distinct from old.user_id then
      raise exception 'The owner of a thread cannot change';
    end if;
    new.touched_at = now();
  end if;

  new.name = btrim(new.name);
  if new.parent_id is not null and not exists (
    select 1
    from public.threads parent
    where parent.id = new.parent_id
      and parent.user_id = new.user_id
  ) then
    raise exception 'Parent thread not found';
  end if;
  return new;
end;
$$;

drop trigger if exists threads_guard_thread on public.threads;
create trigger threads_guard_thread
  before insert or update on public.threads
  for each row
  execute function public.threads_guard_thread();

create or replace function public.threads_guard_entry()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.thread_id is distinct from old.thread_id then
    raise exception 'A log entry cannot move to another thread';
  end if;

  if not exists (select 1 from public.threads where id = new.thread_id) then
    raise exception 'Thread not found';
  end if;

  new.body = btrim(new.body);
  if tg_op = 'UPDATE' then
    new.updated_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists threads_guard_entry on public.threads_entries;
create trigger threads_guard_entry
  before insert or update on public.threads_entries
  for each row
  execute function public.threads_guard_entry();

create or replace function public.threads_touch_from_entry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.threads
  set name = name
  where id = new.thread_id;
  return new;
end;
$$;

drop trigger if exists threads_touch_from_entry on public.threads_entries;
create trigger threads_touch_from_entry
  after insert or update on public.threads_entries
  for each row
  execute function public.threads_touch_from_entry();

create or replace function public.threads_touch_from_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    update public.threads
    set name = name
    where id = old.thread_id;
    return old;
  end if;
  update public.threads
  set name = name
  where id = new.thread_id;
  return new;
end;
$$;

drop trigger if exists threads_touch_from_link on public.threads_role_links;
create trigger threads_touch_from_link
  after insert or delete on public.threads_role_links
  for each row
  execute function public.threads_touch_from_link();

create or replace function public.threads_create_role(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_name, ''));
  created uuid;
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
  insert into public.threads_roles (user_id, name, active)
  values (auth.uid(), trimmed, false)
  returning id into created;
  return created;
exception
  when unique_violation then
    raise exception 'You already have a role with that name';
end;
$$;

create or replace function public.threads_rename_role(p_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_name, ''));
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
  update public.threads_roles
  set name = trimmed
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

create or replace function public.threads_set_role_active(p_id uuid, p_active boolean)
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
  set active = p_active
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Role not found';
  end if;
end;
$$;

create or replace function public.threads_delete_role(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not exists (
    select 1 from public.threads_roles
    where id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Role not found';
  end if;
  if exists (
    select 1 from public.threads_role_links
    where role_id = p_id
  ) then
    raise exception 'This role is still used by a thread';
  end if;
  delete from public.threads_roles
  where id = p_id
    and user_id = auth.uid();
end;
$$;

create or replace function public.threads_require_roles(p_role_ids uuid[])
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  wanted uuid[];
  found_count int;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select coalesce(array_agg(distinct role_id), '{}')
  into wanted
  from unnest(coalesce(p_role_ids, '{}')) as role_id;
  if coalesce(array_length(wanted, 1), 0) < 1 then
    raise exception 'A thread needs at least one role';
  end if;
  select count(*)
  into found_count
  from public.threads_roles
  where user_id = auth.uid()
    and id = any (wanted);
  if found_count <> coalesce(array_length(wanted, 1), 0) then
    raise exception 'Role not found';
  end if;
  return wanted;
end;
$$;

create or replace function public.threads_create(
  p_name text,
  p_role_ids uuid[],
  p_parent_id uuid,
  p_note text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_name, ''));
  note text := nullif(btrim(coalesce(p_note, '')), '');
  wanted uuid[];
  created uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed) = 0 then
    raise exception 'A thread name must contain text';
  end if;
  if char_length(trimmed) > 200 then
    raise exception 'A thread name must be at most 200 characters';
  end if;
  if note is not null and char_length(note) > 5000 then
    raise exception 'A log entry must be at most 5000 characters';
  end if;
  if p_parent_id is not null and not exists (
    select 1 from public.threads
    where id = p_parent_id and user_id = auth.uid()
  ) then
    raise exception 'Parent thread not found';
  end if;
  wanted := public.threads_require_roles(p_role_ids);
  insert into public.threads (user_id, parent_id, name, status)
  values (auth.uid(), p_parent_id, trimmed, 'doing')
  returning id into created;
  insert into public.threads_role_links (thread_id, role_id)
  select created, role_id
  from unnest(wanted) as role_id;
  if note is not null then
    insert into public.threads_entries (thread_id, body)
    values (created, note);
  end if;
  return created;
end;
$$;

create or replace function public.threads_rename(p_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_name, ''));
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed) = 0 then
    raise exception 'A thread name must contain text';
  end if;
  if char_length(trimmed) > 200 then
    raise exception 'A thread name must be at most 200 characters';
  end if;
  update public.threads
  set name = trimmed
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Thread not found';
  end if;
end;
$$;

create or replace function public.threads_set_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if p_status not in ('doing', 'waiting', 'blocked', 'done') then
    raise exception 'Status must be Doing, Waiting, Blocked, or Done';
  end if;
  update public.threads
  set status = p_status
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Thread not found';
  end if;
end;
$$;

create or replace function public.threads_set_roles(p_id uuid, p_role_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  wanted uuid[];
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not exists (
    select 1 from public.threads
    where id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Thread not found';
  end if;
  wanted := public.threads_require_roles(p_role_ids);
  delete from public.threads_role_links
  where thread_id = p_id;
  insert into public.threads_role_links (thread_id, role_id)
  select p_id, role_id
  from unnest(wanted) as role_id;
end;
$$;

create or replace function public.threads_add_entry(p_thread_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed) = 0 then
    raise exception 'A log entry must contain text';
  end if;
  if char_length(trimmed) > 5000 then
    raise exception 'A log entry must be at most 5000 characters';
  end if;
  if not exists (
    select 1 from public.threads
    where id = p_thread_id and user_id = auth.uid()
  ) then
    raise exception 'Thread not found';
  end if;
  insert into public.threads_entries (thread_id, body)
  values (p_thread_id, trimmed);
end;
$$;

create or replace function public.threads_edit_entry(p_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed) = 0 then
    raise exception 'A log entry must contain text';
  end if;
  if char_length(trimmed) > 5000 then
    raise exception 'A log entry must be at most 5000 characters';
  end if;
  update public.threads_entries entry
  set body = trimmed
  where entry.id = p_id
    and exists (
      select 1
      from public.threads thread
      where thread.id = entry.thread_id
        and thread.user_id = auth.uid()
    );
  if not found then
    raise exception 'Log entry not found';
  end if;
end;
$$;

create or replace function public.threads_delete_thread(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if not exists (
    select 1 from public.threads
    where id = p_id and user_id = auth.uid()
  ) then
    raise exception 'Thread not found';
  end if;
  if exists (
    select 1 from public.threads
    where parent_id = p_id and user_id = auth.uid()
  ) then
    raise exception 'This thread has children';
  end if;
  delete from public.threads
  where id = p_id
    and user_id = auth.uid();
end;
$$;

revoke all on function public.threads_guard_thread() from public;
revoke all on function public.threads_guard_entry() from public;
revoke all on function public.threads_touch_from_entry() from public;
revoke all on function public.threads_touch_from_link() from public;
revoke all on function public.threads_create_role(text) from public;
revoke all on function public.threads_rename_role(uuid, text) from public;
revoke all on function public.threads_set_role_active(uuid, boolean) from public;
revoke all on function public.threads_delete_role(uuid) from public;
revoke all on function public.threads_require_roles(uuid[]) from public;
revoke all on function public.threads_create(text, uuid[], uuid, text) from public;
revoke all on function public.threads_rename(uuid, text) from public;
revoke all on function public.threads_set_status(uuid, text) from public;
revoke all on function public.threads_set_roles(uuid, uuid[]) from public;
revoke all on function public.threads_add_entry(uuid, text) from public;
revoke all on function public.threads_edit_entry(uuid, text) from public;
revoke all on function public.threads_delete_thread(uuid) from public;

grant execute on function public.threads_create_role(text) to authenticated;
grant execute on function public.threads_rename_role(uuid, text) to authenticated;
grant execute on function public.threads_set_role_active(uuid, boolean) to authenticated;
grant execute on function public.threads_delete_role(uuid) to authenticated;
grant execute on function public.threads_create(text, uuid[], uuid, text) to authenticated;
grant execute on function public.threads_rename(uuid, text) to authenticated;
grant execute on function public.threads_set_status(uuid, text) to authenticated;
grant execute on function public.threads_set_roles(uuid, uuid[]) to authenticated;
grant execute on function public.threads_add_entry(uuid, text) to authenticated;
grant execute on function public.threads_edit_entry(uuid, text) to authenticated;
grant execute on function public.threads_delete_thread(uuid) to authenticated;
