--IDEMPOTENT
-- Assets: a Kind can be one of the built-in labels, or a name the signed-in
-- person adds. Accounts still store the kind as text: a built-in slug, or the
-- custom kind's id.

create table if not exists public.assets_kinds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint assets_kinds_name_text check (char_length(btrim(name)) > 0),
  constraint assets_kinds_name_length check (char_length(name) <= 40)
);

create index if not exists assets_kinds_user_created_idx
  on public.assets_kinds (user_id, created_at);

create unique index if not exists assets_kinds_user_name_idx
  on public.assets_kinds (user_id, lower(btrim(name)));

alter table public.assets_kinds enable row level security;

drop policy if exists "Users read own assets kinds" on public.assets_kinds;
create policy "Users read own assets kinds"
  on public.assets_kinds
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.assets_kinds from anon, authenticated;
grant select on table public.assets_kinds to authenticated;

alter table public.assets_accounts drop constraint if exists assets_accounts_kind;

create or replace function public.assets_kind_is_allowed(p_user_id uuid, p_kind text)
returns boolean
language sql
stable
set search_path = public
as $$
  select
    p_kind in ('bank', 'fund', 'credits', 'device', 'other')
    or (
      p_user_id is not null
      and p_kind ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and exists (
        select 1
        from public.assets_kinds kind
        where kind.id::text = p_kind
          and kind.user_id = p_user_id
      )
    );
$$;

create or replace function public.assets_guard_account()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'The owner of an account cannot change';
  end if;

  if not public.assets_kind_is_allowed(new.user_id, new.kind) then
    raise exception 'Kind must be one of your kinds';
  end if;

  new.name = btrim(new.name);
  new.unit = btrim(new.unit);
  new.description = btrim(new.description);
  new.location = btrim(new.location);
  if tg_op = 'UPDATE' then
    new.updated_at = now();
  end if;
  return new;
end;
$$;

create or replace function public.assets_require_kind(p_kind text)
returns text
language plpgsql
set search_path = public
as $$
begin
  if not public.assets_kind_is_allowed(auth.uid(), p_kind) then
    raise exception 'Kind must be one of your kinds';
  end if;
  return p_kind;
end;
$$;

create or replace function public.assets_create_kind(p_name text)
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
    raise exception 'A kind name must contain text';
  end if;
  if char_length(trimmed) > 40 then
    raise exception 'A kind name must be at most 40 characters';
  end if;
  if lower(trimmed) in ('bank', 'fund', 'credits', 'device', 'other') then
    raise exception 'That kind already exists';
  end if;

  begin
    insert into public.assets_kinds (user_id, name)
    values (auth.uid(), trimmed)
    returning id into created;
  exception
    when unique_violation then
      raise exception 'That kind already exists';
  end;

  return created;
end;
$$;

revoke all on function public.assets_kind_is_allowed(uuid, text) from public;
revoke all on function public.assets_kind_is_allowed(uuid, text) from anon, authenticated;
revoke all on function public.assets_create_kind(text) from public;
revoke all on function public.assets_create_kind(text) from anon;
grant execute on function public.assets_create_kind(text) to authenticated;
