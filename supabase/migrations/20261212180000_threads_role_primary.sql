--IDEMPOTENT
-- One primary personality among a user's active roles. Used for Dynamic Island /
-- Live Activity display of "which hat is on."

alter table public.threads_roles
  add column if not exists is_primary boolean not null default false;

create unique index if not exists threads_roles_one_primary_per_user
  on public.threads_roles (user_id)
  where is_primary;

alter table public.threads_roles
  drop constraint if exists threads_roles_primary_implies_active;

alter table public.threads_roles
  add constraint threads_roles_primary_implies_active
  check (not is_primary or (active and not archived));

comment on column public.threads_roles.is_primary is
  'At most one primary role per user. Must be active and not archived.';

create or replace function public.threads_set_role_active(p_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  has_primary boolean;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  update public.threads_roles
  set
    active = p_active,
    is_primary = case when p_active then is_primary else false end
  where id = p_id
    and user_id = auth.uid()
    and not archived;
  if not found then
    raise exception 'Role not found';
  end if;

  -- First active role becomes primary when none is set.
  if p_active then
    select exists (
      select 1
      from public.threads_roles
      where user_id = auth.uid()
        and is_primary
    )
      into has_primary;
    if not has_primary then
      update public.threads_roles
      set is_primary = true
      where id = p_id
        and user_id = auth.uid();
    end if;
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
  set
    archived = p_archived,
    active = case when p_archived then false else active end,
    is_primary = case when p_archived then false else is_primary end
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Role not found';
  end if;
end;
$$;

create or replace function public.threads_set_role_primary(p_id uuid)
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
    select 1
    from public.threads_roles
    where id = p_id
      and user_id = auth.uid()
      and active
      and not archived
  ) then
    raise exception 'Turn the role on before making it primary';
  end if;

  update public.threads_roles
  set is_primary = false
  where user_id = auth.uid()
    and is_primary
    and id <> p_id;

  update public.threads_roles
  set is_primary = true
  where id = p_id
    and user_id = auth.uid();
end;
$$;

revoke all on function public.threads_set_role_primary(uuid) from public;
grant execute on function public.threads_set_role_primary(uuid) to authenticated;
