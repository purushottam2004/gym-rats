--IDEMPOTENT
-- Diary: search, moving and reordering notes, renaming and reordering workspaces.
-- Every function runs as the caller, so row level security still applies.

alter table public.diary_workspaces
  add column if not exists position integer not null default 0;

-- Notes whose title or visible text contains every word of the query.
-- Tags are stripped first, so a search for "div" does not match markup.
create or replace function public.diary_search(p_query text)
returns table (id uuid, workspace_id uuid, title text, snippet text)
language sql
stable
security invoker
set search_path = public
as $$
  with words as (
    select lower(word) as word
    from regexp_split_to_table(btrim(coalesce(p_query, '')), '\s+') as word
    where word <> ''
  ),
  plain as (
    select
      n.id,
      n.workspace_id,
      n.title,
      n.updated_at,
      btrim(regexp_replace(
        replace(replace(replace(replace(replace(replace(
          regexp_replace(n.html, '<[^>]*>', ' ', 'g'),
          '&nbsp;', ' '), '&lt;', '<'), '&gt;', '>'), '&quot;', '"'), '&#39;', ''''), '&amp;', '&'),
        '\s+', ' ', 'g'
      )) as body
    from public.diary_notes n
  )
  select
    p.id,
    p.workspace_id,
    p.title,
    substr(
      p.body,
      greatest(1, strpos(lower(p.body), (select w.word from words w limit 1)) - 40),
      140
    ) as snippet
  from plain p
  where exists (select 1 from words)
    and not exists (
      select 1 from words w
      where strpos(lower(p.title || ' ' || p.body), w.word) = 0
    )
  order by
    (not exists (select 1 from words w where strpos(lower(p.title), w.word) = 0)) desc,
    p.updated_at desc
  limit 50;
$$;

-- Moves a note, with everything inside it, under another note in any workspace.
create or replace function public.diary_move_note(p_note uuid, p_parent uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  target_workspace uuid;
  subtree uuid[];
begin
  if not exists (
    select 1 from public.diary_notes where id = p_note and parent_id is not null
  ) then
    raise exception 'This note cannot be moved';
  end if;

  select workspace_id into target_workspace
  from public.diary_notes where id = p_parent;
  if target_workspace is null then
    raise exception 'Destination not found';
  end if;

  with recursive inside as (
    select id from public.diary_notes where id = p_note
    union
    select n.id from public.diary_notes n join inside i on n.parent_id = i.id
  )
  select array_agg(id) into subtree from inside;

  if p_parent = any (subtree) then
    raise exception 'A note cannot be moved inside itself';
  end if;

  -- One statement, so the parent and workspace foreign keys are checked together.
  update public.diary_notes n
  set
    workspace_id = target_workspace,
    parent_id = case when n.id = p_note then p_parent else n.parent_id end,
    position = case when n.id = p_note then extract(epoch from now())::integer else n.position end
  where n.id = any (subtree);
end;
$$;

-- Puts the notes inside one note in the given order.
create or replace function public.diary_reorder_notes(p_parent uuid, p_ids uuid[])
returns void
language sql
security invoker
set search_path = public
as $$
  update public.diary_notes
  set position = array_position(p_ids, id)
  where parent_id = p_parent and id = any (p_ids);
$$;

create or replace function public.diary_reorder_workspaces(p_ids uuid[])
returns void
language sql
security invoker
set search_path = public
as $$
  update public.diary_workspaces
  set position = array_position(p_ids, id)
  where id = any (p_ids);
$$;

-- A workspace and its root note share one name.
create or replace function public.diary_rename_workspace(p_workspace uuid, p_name text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_name, ''));
begin
  if char_length(trimmed) = 0 then
    raise exception 'Workspace name is required';
  end if;
  update public.diary_workspaces set name = trimmed where id = p_workspace;
  if not found then
    raise exception 'Workspace not found';
  end if;
  update public.diary_notes
  set title = trimmed, updated_at = now()
  where workspace_id = p_workspace and parent_id is null;
end;
$$;

-- As before, but a new workspace goes after the ones already arranged.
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
  insert into public.diary_workspaces (user_id, name, position)
  values (
    auth.uid(),
    trimmed,
    (select coalesce(max(position), 0) + 1 from public.diary_workspaces where user_id = auth.uid())
  )
  returning id into new_id;
  insert into public.diary_notes (user_id, workspace_id, title)
  values (auth.uid(), new_id, trimmed);
  return new_id;
end;
$$;

revoke all on function public.diary_search(text) from public, anon;
revoke all on function public.diary_move_note(uuid, uuid) from public, anon;
revoke all on function public.diary_reorder_notes(uuid, uuid[]) from public, anon;
revoke all on function public.diary_reorder_workspaces(uuid[]) from public, anon;
revoke all on function public.diary_rename_workspace(uuid, text) from public, anon;
grant execute on function public.diary_search(text) to authenticated;
grant execute on function public.diary_move_note(uuid, uuid) to authenticated;
grant execute on function public.diary_reorder_notes(uuid, uuid[]) to authenticated;
grant execute on function public.diary_reorder_workspaces(uuid[]) to authenticated;
grant execute on function public.diary_rename_workspace(uuid, text) to authenticated;
