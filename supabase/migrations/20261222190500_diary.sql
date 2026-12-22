--IDEMPOTENT
-- Diary: per-account workspaces and a tree of HTML notes.
-- Each workspace has exactly one root note (parent_id is null).

create table if not exists public.diary_workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint diary_workspaces_name_text check (char_length(btrim(name)) > 0),
  constraint diary_workspaces_name_length check (char_length(name) <= 200),
  constraint diary_workspaces_owner unique (id, user_id)
);

create table if not exists public.diary_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  workspace_id uuid not null,
  parent_id uuid,
  title text not null default '',
  html text not null default '',
  position integer not null default 0,
  source_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint diary_notes_title_length check (char_length(title) <= 500),
  constraint diary_notes_html_length check (octet_length(html) <= 2000000),
  constraint diary_notes_parent_not_self check (parent_id is null or parent_id <> id),
  constraint diary_notes_in_workspace unique (id, workspace_id),
  -- A note's workspace belongs to the same account, and its parent sits in the same workspace.
  constraint diary_notes_workspace foreign key (workspace_id, user_id)
    references public.diary_workspaces (id, user_id) on delete cascade,
  constraint diary_notes_parent foreign key (parent_id, workspace_id)
    references public.diary_notes (id, workspace_id) on delete cascade
);

create unique index if not exists diary_notes_one_root_idx
  on public.diary_notes (workspace_id) where parent_id is null;
create unique index if not exists diary_notes_source_idx
  on public.diary_notes (user_id, source_id) where source_id is not null;
create index if not exists diary_notes_parent_idx
  on public.diary_notes (parent_id, position, created_at);

alter table public.diary_workspaces enable row level security;
alter table public.diary_notes enable row level security;

drop policy if exists "Users manage own diary workspaces" on public.diary_workspaces;
create policy "Users manage own diary workspaces"
  on public.diary_workspaces for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users manage own diary notes" on public.diary_notes;
create policy "Users manage own diary notes"
  on public.diary_notes for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.diary_workspaces, public.diary_notes from anon;
grant select, insert, update, delete
  on public.diary_workspaces, public.diary_notes to authenticated;

-- Workspace and its root note are created together.
create or replace function public.diary_create_workspace(p_name text)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_name, ''));
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed) = 0 then
    raise exception 'Workspace name is required';
  end if;
  insert into public.diary_workspaces (user_id, name)
  values (auth.uid(), trimmed)
  returning id into new_id;
  insert into public.diary_notes (user_id, workspace_id, title)
  values (auth.uid(), new_id, trimmed);
  return new_id;
end;
$$;

revoke all on function public.diary_create_workspace(text) from public, anon;
grant execute on function public.diary_create_workspace(text) to authenticated;
