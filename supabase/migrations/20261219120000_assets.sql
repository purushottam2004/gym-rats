--IDEMPOTENT
-- Assets: one Account type (bank, fund, credits, device, or other) with a
-- quantity, a doing-status, and plus/minus Transactions. Solo. Writes go
-- through RPCs so quantity stays in step with the transaction list.

create table if not exists public.assets_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null,
  kind text not null,
  unit text not null,
  quantity numeric not null default 0,
  status text not null default 'idle',
  description text not null default '',
  location text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assets_accounts_name_text check (char_length(btrim(name)) > 0),
  constraint assets_accounts_name_length check (char_length(name) <= 200),
  constraint assets_accounts_kind check (kind in ('bank', 'fund', 'credits', 'device', 'other')),
  constraint assets_accounts_unit_text check (char_length(btrim(unit)) > 0),
  constraint assets_accounts_unit_length check (char_length(unit) <= 32),
  constraint assets_accounts_status check (status in ('idle', 'reserved', 'in_use', 'yielding')),
  constraint assets_accounts_description_length check (char_length(description) <= 2000),
  constraint assets_accounts_location_length check (char_length(location) <= 200)
);

create index if not exists assets_accounts_user_updated_idx
  on public.assets_accounts (user_id, updated_at desc);

create table if not exists public.assets_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.assets_accounts (id) on delete cascade,
  amount numeric not null,
  classification text not null,
  description text not null,
  created_at timestamptz not null default now(),
  constraint assets_transactions_amount_nonzero check (amount <> 0),
  constraint assets_transactions_classification check (
    classification in ('inflow', 'outflow', 'yield', 'transfer', 'adjustment')
  ),
  constraint assets_transactions_description_text check (char_length(btrim(description)) > 0),
  constraint assets_transactions_description_length check (char_length(description) <= 2000)
);

create index if not exists assets_transactions_account_created_idx
  on public.assets_transactions (account_id, created_at desc);

alter table public.assets_accounts enable row level security;
alter table public.assets_transactions enable row level security;

drop policy if exists "Users read own assets accounts" on public.assets_accounts;
create policy "Users read own assets accounts"
  on public.assets_accounts
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users read own assets transactions" on public.assets_transactions;
create policy "Users read own assets transactions"
  on public.assets_transactions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.assets_accounts account
      where account.id = account_id
        and account.user_id = auth.uid()
    )
  );

revoke all on table public.assets_accounts from anon, authenticated;
revoke all on table public.assets_transactions from anon, authenticated;
grant select on table public.assets_accounts to authenticated;
grant select on table public.assets_transactions to authenticated;

create or replace function public.assets_guard_account()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'The owner of an account cannot change';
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

drop trigger if exists assets_guard_account on public.assets_accounts;
create trigger assets_guard_account
  before insert or update on public.assets_accounts
  for each row
  execute function public.assets_guard_account();

create or replace function public.assets_guard_transaction()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' and new.account_id is distinct from old.account_id then
    raise exception 'A transaction cannot move to another account';
  end if;

  if not exists (select 1 from public.assets_accounts where id = new.account_id) then
    raise exception 'Account not found';
  end if;

  new.description = btrim(new.description);
  return new;
end;
$$;

drop trigger if exists assets_guard_transaction on public.assets_transactions;
create trigger assets_guard_transaction
  before insert or update on public.assets_transactions
  for each row
  execute function public.assets_guard_transaction();

create or replace function public.assets_require_kind(p_kind text)
returns text
language plpgsql
as $$
begin
  if p_kind not in ('bank', 'fund', 'credits', 'device', 'other') then
    raise exception 'Kind must be Bank, Fund, Credits, Device, or Other';
  end if;
  return p_kind;
end;
$$;

create or replace function public.assets_require_status(p_status text)
returns text
language plpgsql
as $$
begin
  if p_status not in ('idle', 'reserved', 'in_use', 'yielding') then
    raise exception 'Status must be Idle, Reserved, In use, or Yielding';
  end if;
  return p_status;
end;
$$;

create or replace function public.assets_require_classification(p_classification text)
returns text
language plpgsql
as $$
begin
  if p_classification not in ('inflow', 'outflow', 'yield', 'transfer', 'adjustment') then
    raise exception 'Classification must be Inflow, Outflow, Yield, Transfer, or Adjustment';
  end if;
  return p_classification;
end;
$$;

create or replace function public.assets_create_account(
  p_name text,
  p_kind text,
  p_unit text,
  p_quantity numeric,
  p_status text,
  p_description text,
  p_location text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed_name text := btrim(coalesce(p_name, ''));
  trimmed_unit text := btrim(coalesce(p_unit, ''));
  trimmed_description text := btrim(coalesce(p_description, ''));
  trimmed_location text := btrim(coalesce(p_location, ''));
  created uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed_name) = 0 then
    raise exception 'An account name must contain text';
  end if;
  if char_length(trimmed_name) > 200 then
    raise exception 'An account name must be at most 200 characters';
  end if;
  if char_length(trimmed_unit) = 0 then
    raise exception 'A unit must contain text';
  end if;
  if char_length(trimmed_unit) > 32 then
    raise exception 'A unit must be at most 32 characters';
  end if;
  if char_length(trimmed_description) > 2000 then
    raise exception 'A description must be at most 2000 characters';
  end if;
  if char_length(trimmed_location) > 200 then
    raise exception 'A location must be at most 200 characters';
  end if;
  if p_quantity is null then
    raise exception 'Quantity must be a number';
  end if;
  perform public.assets_require_kind(p_kind);
  perform public.assets_require_status(p_status);
  insert into public.assets_accounts (
    user_id, name, kind, unit, quantity, status, description, location
  )
  values (
    auth.uid(),
    trimmed_name,
    p_kind,
    trimmed_unit,
    p_quantity,
    p_status,
    trimmed_description,
    trimmed_location
  )
  returning id into created;
  return created;
end;
$$;

create or replace function public.assets_save_account(
  p_id uuid,
  p_name text,
  p_kind text,
  p_unit text,
  p_description text,
  p_location text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed_name text := btrim(coalesce(p_name, ''));
  trimmed_unit text := btrim(coalesce(p_unit, ''));
  trimmed_description text := btrim(coalesce(p_description, ''));
  trimmed_location text := btrim(coalesce(p_location, ''));
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed_name) = 0 then
    raise exception 'An account name must contain text';
  end if;
  if char_length(trimmed_name) > 200 then
    raise exception 'An account name must be at most 200 characters';
  end if;
  if char_length(trimmed_unit) = 0 then
    raise exception 'A unit must contain text';
  end if;
  if char_length(trimmed_unit) > 32 then
    raise exception 'A unit must be at most 32 characters';
  end if;
  if char_length(trimmed_description) > 2000 then
    raise exception 'A description must be at most 2000 characters';
  end if;
  if char_length(trimmed_location) > 200 then
    raise exception 'A location must be at most 200 characters';
  end if;
  perform public.assets_require_kind(p_kind);
  update public.assets_accounts
  set
    name = trimmed_name,
    kind = p_kind,
    unit = trimmed_unit,
    description = trimmed_description,
    location = trimmed_location
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Account not found';
  end if;
end;
$$;

create or replace function public.assets_set_status(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  perform public.assets_require_status(p_status);
  update public.assets_accounts
  set status = p_status
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Account not found';
  end if;
end;
$$;

create or replace function public.assets_add_transaction(
  p_account_id uuid,
  p_amount numeric,
  p_classification text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_description, ''));
  created uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if p_amount is null or p_amount = 0 then
    raise exception 'Amount cannot be zero';
  end if;
  if char_length(trimmed) = 0 then
    raise exception 'A transaction description must contain text';
  end if;
  if char_length(trimmed) > 2000 then
    raise exception 'A transaction description must be at most 2000 characters';
  end if;
  perform public.assets_require_classification(p_classification);
  if not exists (
    select 1 from public.assets_accounts
    where id = p_account_id and user_id = auth.uid()
  ) then
    raise exception 'Account not found';
  end if;
  insert into public.assets_transactions (account_id, amount, classification, description)
  values (p_account_id, p_amount, p_classification, trimmed)
  returning id into created;
  update public.assets_accounts
  set quantity = quantity + p_amount
  where id = p_account_id
    and user_id = auth.uid();
  return created;
end;
$$;

create or replace function public.assets_delete_account(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from public.assets_accounts
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Account not found';
  end if;
end;
$$;

revoke all on function public.assets_guard_account() from public;
revoke all on function public.assets_guard_transaction() from public;
revoke all on function public.assets_require_kind(text) from public;
revoke all on function public.assets_require_status(text) from public;
revoke all on function public.assets_require_classification(text) from public;
revoke all on function public.assets_create_account(text, text, text, numeric, text, text, text) from public;
revoke all on function public.assets_save_account(uuid, text, text, text, text, text) from public;
revoke all on function public.assets_set_status(uuid, text) from public;
revoke all on function public.assets_add_transaction(uuid, numeric, text, text) from public;
revoke all on function public.assets_delete_account(uuid) from public;

grant execute on function public.assets_create_account(text, text, text, numeric, text, text, text) to authenticated;
grant execute on function public.assets_save_account(uuid, text, text, text, text, text) to authenticated;
grant execute on function public.assets_set_status(uuid, text) to authenticated;
grant execute on function public.assets_add_transaction(uuid, numeric, text, text) to authenticated;
grant execute on function public.assets_delete_account(uuid) to authenticated;
