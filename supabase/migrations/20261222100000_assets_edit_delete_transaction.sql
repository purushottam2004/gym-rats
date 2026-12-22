--IDEMPOTENT
-- Assets: a transaction description can change, and a transaction can be
-- deleted. Deleting reverses that amount on the Account. A Transfer is two
-- rows that share transfer_id, so deleting either side undoes both Accounts.

alter table public.assets_transactions
  add column if not exists transfer_id uuid;

create index if not exists assets_transactions_transfer_idx
  on public.assets_transactions (transfer_id)
  where transfer_id is not null;

create or replace function public.assets_transfer(
  p_from_id uuid,
  p_to_id uuid,
  p_amount numeric,
  p_description text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  source public.assets_accounts%rowtype;
  dest public.assets_accounts%rowtype;
  factor numeric;
  credit numeric;
  note text := btrim(coalesce(p_description, ''));
  grouped uuid := gen_random_uuid();
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if p_from_id is null or p_to_id is null or p_from_id = p_to_id then
    raise exception 'Pick two different accounts';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be greater than zero';
  end if;
  if char_length(note) = 0 then
    note := 'Transfer';
  end if;
  if char_length(note) > 2000 then
    raise exception 'A transaction description must be at most 2000 characters';
  end if;

  perform 1
  from public.assets_accounts
  where user_id = auth.uid()
    and id in (p_from_id, p_to_id)
  order by id
  for update;

  select * into source
  from public.assets_accounts
  where id = p_from_id and user_id = auth.uid();
  if not found then
    raise exception 'Account not found';
  end if;

  select * into dest
  from public.assets_accounts
  where id = p_to_id and user_id = auth.uid();
  if not found then
    raise exception 'Account not found';
  end if;

  if source.quantity < p_amount then
    raise exception 'Not enough on that account';
  end if;

  factor := public.assets_conversion_factor(auth.uid(), source.unit, dest.unit);
  if factor is null then
    raise exception 'No rate from % to %', source.unit, dest.unit;
  end if;

  credit := p_amount * factor;
  if credit = 0 then
    raise exception 'Converted amount cannot be zero';
  end if;

  insert into public.assets_transactions (account_id, amount, classification, description, transfer_id)
  values
    (source.id, -p_amount, 'transfer', note || ' to ' || dest.name, grouped),
    (dest.id, credit, 'transfer', note || ' from ' || source.name, grouped);

  update public.assets_accounts
  set quantity = quantity - p_amount
  where id = source.id and user_id = auth.uid();

  update public.assets_accounts
  set quantity = quantity + credit
  where id = dest.id and user_id = auth.uid();
end;
$$;

create or replace function public.assets_save_transaction_description(
  p_id uuid,
  p_description text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  trimmed text := btrim(coalesce(p_description, ''));
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  if char_length(trimmed) = 0 then
    raise exception 'A transaction description must contain text';
  end if;
  if char_length(trimmed) > 2000 then
    raise exception 'A transaction description must be at most 2000 characters';
  end if;

  update public.assets_transactions tx
  set description = trimmed
  from public.assets_accounts account
  where tx.id = p_id
    and account.id = tx.account_id
    and account.user_id = auth.uid();
  if not found then
    raise exception 'Transaction not found';
  end if;
end;
$$;

create or replace function public.assets_delete_transaction(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  tx public.assets_transactions%rowtype;
  pair public.assets_transactions%rowtype;
  other_name text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select t.* into tx
  from public.assets_transactions t
  join public.assets_accounts account on account.id = t.account_id
  where t.id = p_id
    and account.user_id = auth.uid()
  for update of t;
  if not found then
    raise exception 'Transaction not found';
  end if;

  if tx.transfer_id is not null then
    select t.* into pair
    from public.assets_transactions t
    join public.assets_accounts account on account.id = t.account_id
    where t.transfer_id = tx.transfer_id
      and t.id <> tx.id
      and account.user_id = auth.uid()
    for update of t;
  elsif tx.classification = 'transfer' then
    select account.name into other_name
    from public.assets_accounts account
    where account.id = tx.account_id;

    select t.* into pair
    from public.assets_transactions t
    join public.assets_accounts account on account.id = t.account_id
    where account.user_id = auth.uid()
      and t.id <> tx.id
      and t.classification = 'transfer'
      and t.transfer_id is null
      and t.account_id <> tx.account_id
      and abs(extract(epoch from (t.created_at - tx.created_at))) < 2
      and sign(t.amount) <> sign(tx.amount)
      and (
        tx.description like '% to ' || account.name
        or tx.description like '% from ' || account.name
      )
    order by abs(extract(epoch from (t.created_at - tx.created_at)))
    limit 1
    for update of t;
  end if;

  update public.assets_accounts
  set quantity = quantity - tx.amount
  where id = tx.account_id
    and user_id = auth.uid();

  delete from public.assets_transactions where id = tx.id;

  if pair.id is not null then
    update public.assets_accounts
    set quantity = quantity - pair.amount
    where id = pair.account_id
      and user_id = auth.uid();
    delete from public.assets_transactions where id = pair.id;
  end if;
end;
$$;

revoke all on function public.assets_transfer(uuid, uuid, numeric, text) from public;
revoke all on function public.assets_transfer(uuid, uuid, numeric, text) from anon;
revoke all on function public.assets_save_transaction_description(uuid, text) from public;
revoke all on function public.assets_save_transaction_description(uuid, text) from anon;
revoke all on function public.assets_delete_transaction(uuid) from public;
revoke all on function public.assets_delete_transaction(uuid) from anon;

grant execute on function public.assets_transfer(uuid, uuid, numeric, text) to authenticated;
grant execute on function public.assets_save_transaction_description(uuid, text) to authenticated;
grant execute on function public.assets_delete_transaction(uuid) to authenticated;
