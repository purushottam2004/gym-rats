--IDEMPOTENT
-- Assets: move quantity from one Account to another. Same unit keeps the
-- number. Different units use the person's Rates, including the reverse of a
-- saved Rate and a chain through other units. Both sides are written together.

create or replace function public.assets_conversion_factor(
  p_user_id uuid,
  p_from_name text,
  p_to_name text
)
returns numeric
language plpgsql
stable
set search_path = public
as $$
declare
  from_id uuid;
  to_id uuid;
  factor numeric;
begin
  if lower(btrim(p_from_name)) = lower(btrim(p_to_name)) then
    return 1;
  end if;

  select id into from_id
  from public.assets_units
  where user_id = p_user_id
    and lower(btrim(name)) = lower(btrim(p_from_name));

  select id into to_id
  from public.assets_units
  where user_id = p_user_id
    and lower(btrim(name)) = lower(btrim(p_to_name));

  if from_id is null or to_id is null then
    return null;
  end if;

  with recursive edges as (
    select rate.from_unit_id as src, rate.to_unit_id as dst, rate.rate as factor
    from public.assets_unit_rates rate
    where rate.user_id = p_user_id
    union all
    select rate.to_unit_id, rate.from_unit_id, 1 / rate.rate
    from public.assets_unit_rates rate
    where rate.user_id = p_user_id
  ),
  walk as (
    select edges.dst as unit_id, edges.factor, array[edges.src, edges.dst] as path
    from edges
    where edges.src = from_id
    union all
    select edges.dst, walk.factor * edges.factor, walk.path || edges.dst
    from walk
    join edges on edges.src = walk.unit_id
    where not edges.dst = any (walk.path)
  )
  select walk.factor into factor
  from walk
  where walk.unit_id = to_id
  order by cardinality(walk.path)
  limit 1;

  return factor;
end;
$$;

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

  insert into public.assets_transactions (account_id, amount, classification, description)
  values
    (source.id, -p_amount, 'transfer', note || ' to ' || dest.name),
    (dest.id, credit, 'transfer', note || ' from ' || source.name);

  update public.assets_accounts
  set quantity = quantity - p_amount
  where id = source.id and user_id = auth.uid();

  update public.assets_accounts
  set quantity = quantity + credit
  where id = dest.id and user_id = auth.uid();
end;
$$;

revoke all on function public.assets_conversion_factor(uuid, text, text) from public;
revoke all on function public.assets_conversion_factor(uuid, text, text) from anon, authenticated;
revoke all on function public.assets_transfer(uuid, uuid, numeric, text) from public;
revoke all on function public.assets_transfer(uuid, uuid, numeric, text) from anon;
grant execute on function public.assets_transfer(uuid, uuid, numeric, text) to authenticated;
