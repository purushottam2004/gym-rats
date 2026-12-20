--IDEMPOTENT
-- Assets: units are a catalog the person picks from and can add to.
-- Conversion rates say how many of one unit equal one of another.
-- Accounts still store the unit name, so existing rows keep their label.

create table if not exists public.assets_units (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  constraint assets_units_name_text check (char_length(btrim(name)) > 0),
  constraint assets_units_name_length check (char_length(name) <= 32)
);

create index if not exists assets_units_user_created_idx
  on public.assets_units (user_id, created_at);

create unique index if not exists assets_units_user_name_idx
  on public.assets_units (user_id, lower(btrim(name)));

create table if not exists public.assets_unit_rates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  from_unit_id uuid not null references public.assets_units (id) on delete cascade,
  to_unit_id uuid not null references public.assets_units (id) on delete cascade,
  rate numeric not null,
  updated_at timestamptz not null default now(),
  constraint assets_unit_rates_distinct check (from_unit_id <> to_unit_id),
  constraint assets_unit_rates_positive check (rate > 0),
  constraint assets_unit_rates_pair unique (user_id, from_unit_id, to_unit_id)
);

create index if not exists assets_unit_rates_from_idx
  on public.assets_unit_rates (from_unit_id);

create index if not exists assets_unit_rates_to_idx
  on public.assets_unit_rates (to_unit_id);

alter table public.assets_units enable row level security;
alter table public.assets_unit_rates enable row level security;

drop policy if exists "Users read own assets units" on public.assets_units;
create policy "Users read own assets units"
  on public.assets_units
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users read own assets unit rates" on public.assets_unit_rates;
create policy "Users read own assets unit rates"
  on public.assets_unit_rates
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.assets_units from anon, authenticated;
revoke all on table public.assets_unit_rates from anon, authenticated;
grant select on table public.assets_units to authenticated;
grant select on table public.assets_unit_rates to authenticated;

insert into public.assets_units (user_id, name)
select distinct account.user_id, btrim(account.unit)
from public.assets_accounts account
where char_length(btrim(account.unit)) > 0
on conflict do nothing;

create or replace function public.assets_remember_unit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  insert into public.assets_units (user_id, name)
  values (new.user_id, btrim(new.unit))
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists assets_remember_unit on public.assets_accounts;
create trigger assets_remember_unit
  after insert or update of unit on public.assets_accounts
  for each row
  execute function public.assets_remember_unit();

create or replace function public.assets_ensure_units()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  insert into public.assets_units (user_id, name)
  select account.user_id, btrim(account.unit)
  from public.assets_accounts account
  where account.user_id = auth.uid()
    and char_length(btrim(account.unit)) > 0
  on conflict do nothing;

  if not exists (
    select 1
    from public.assets_units unit
    where unit.user_id = auth.uid()
      and lower(btrim(unit.name)) = 'inr'
  ) then
    insert into public.assets_units (user_id, name)
    values (auth.uid(), 'INR');
  end if;
end;
$$;

create or replace function public.assets_create_unit(p_name text)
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
    raise exception 'A unit must contain text';
  end if;
  if char_length(trimmed) > 32 then
    raise exception 'A unit must be at most 32 characters';
  end if;

  begin
    insert into public.assets_units (user_id, name)
    values (auth.uid(), trimmed)
    returning id into created;
  exception
    when unique_violation then
      raise exception 'That unit already exists';
  end;

  return created;
end;
$$;

create or replace function public.assets_save_rate(
  p_from_unit_id uuid,
  p_to_unit_id uuid,
  p_rate numeric
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if p_from_unit_id is null or p_to_unit_id is null or p_from_unit_id = p_to_unit_id then
    raise exception 'Pick two different units';
  end if;
  if p_rate is null or p_rate <= 0 then
    raise exception 'A rate must be greater than zero';
  end if;
  if not exists (
    select 1 from public.assets_units
    where id = p_from_unit_id and user_id = auth.uid()
  ) or not exists (
    select 1 from public.assets_units
    where id = p_to_unit_id and user_id = auth.uid()
  ) then
    raise exception 'Unit not found';
  end if;

  insert into public.assets_unit_rates (user_id, from_unit_id, to_unit_id, rate)
  values (auth.uid(), p_from_unit_id, p_to_unit_id, p_rate)
  on conflict (user_id, from_unit_id, to_unit_id)
  do update set rate = excluded.rate, updated_at = now();
end;
$$;

revoke all on function public.assets_remember_unit() from public;
revoke all on function public.assets_ensure_units() from public;
revoke all on function public.assets_ensure_units() from anon;
revoke all on function public.assets_create_unit(text) from public;
revoke all on function public.assets_create_unit(text) from anon;
revoke all on function public.assets_save_rate(uuid, uuid, numeric) from public;
revoke all on function public.assets_save_rate(uuid, uuid, numeric) from anon;

grant execute on function public.assets_ensure_units() to authenticated;
grant execute on function public.assets_create_unit(text) to authenticated;
grant execute on function public.assets_save_rate(uuid, uuid, numeric) to authenticated;
