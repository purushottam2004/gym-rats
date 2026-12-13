--IDEMPOTENT
-- A composition is a catalog food made of other catalog foods. Each part is an
-- amount in that food's own measure. Those amounts together are one base of the
-- new food (1 unit, 100 g, 100 ml, or 1 kg). Nutrient amounts are the parts
-- combined with the same scaling as an intake (nutrientBasisSize in
-- react-native/apps/echo/src/lib/nutrition.ts) and are rewritten when a part
-- food's nutrients change. The parts stay.

create table if not exists public.food_composition_parts (
  food_id uuid not null,
  component_food_id uuid not null,
  amount numeric not null check (amount > 0),
  primary key (food_id, component_food_id),
  constraint food_composition_parts_food_id_fkey
    foreign key (food_id) references public.foods (id) on delete cascade,
  constraint food_composition_parts_component_food_id_fkey
    foreign key (component_food_id) references public.foods (id) on delete restrict,
  constraint food_composition_parts_not_self check (food_id <> component_food_id)
);

create index if not exists food_composition_parts_component_idx
  on public.food_composition_parts (component_food_id);

comment on table public.food_composition_parts is
  'Parts of a composed food. amount is in the component food''s measure and, with the other parts, is one base of food_id.';

comment on column public.food_composition_parts.amount is
  'How much of component_food_id, in that food''s measure, is in one base of food_id.';

alter table public.food_composition_parts enable row level security;

drop policy if exists "Read parts of a visible food" on public.food_composition_parts;
create policy "Read parts of a visible food"
  on public.food_composition_parts
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.foods f
      where f.id = food_composition_parts.food_id
        and (
          f.user_id = (select auth.uid())
          or (
            not f.is_other
            and public.shares_group(f.user_id)
          )
          or exists (
            select 1
            from public.intakes i
            where i.food_id = f.id
              and (i.user_id = (select auth.uid()) or public.shares_group(i.user_id))
          )
        )
    )
  );

revoke all on table public.food_composition_parts from anon, authenticated;
grant select on table public.food_composition_parts to authenticated;

-- Depth is raised while nutrients are being rewritten from parts, so those
-- writes do not start another walk and are not rejected as hand-edits.
create or replace function public.food_recompute_depth()
returns integer
language sql
volatile
set search_path = public
as $$
  select coalesce(nullif(current_setting('food.recompute_depth', true), ''), '0')::integer
$$;

create or replace function public.recompute_food_nutrients(p_food_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  dependent_id uuid;
begin
  if not exists (
    select 1
    from public.food_composition_parts
    where food_id = p_food_id
  ) then
    return;
  end if;

  perform set_config(
    'food.recompute_depth',
    (public.food_recompute_depth() + 1)::text,
    true
  );

  begin
    delete from public.food_nutrients where food_id = p_food_id;

    insert into public.food_nutrients (food_id, nutrient_id, amount)
    select p_food_id, scaled.nutrient_id, sum(scaled.amount)
    from (
      select
        fn.nutrient_id,
        (
          p.amount / case
            when c.measure = 'unit' then 1
            when c.basis = 'per_kg' then 1000
            else 100
          end
        ) * fn.amount as amount
      from public.food_composition_parts p
      join public.foods c on c.id = p.component_food_id
      join public.food_nutrients fn on fn.food_id = c.id
      where p.food_id = p_food_id
        and fn.amount > 0
    ) as scaled
    group by scaled.nutrient_id
    having sum(scaled.amount) > 0;

    for dependent_id in
      select parts.food_id
      from public.food_composition_parts parts
      where parts.component_food_id = p_food_id
    loop
      perform public.recompute_food_nutrients(dependent_id);
    end loop;

    perform set_config(
      'food.recompute_depth',
      greatest(public.food_recompute_depth() - 1, 0)::text,
      true
    );
  exception
    when others then
      perform set_config(
        'food.recompute_depth',
        greatest(public.food_recompute_depth() - 1, 0)::text,
        true
      );
      raise;
  end;
end;
$$;

create or replace function public.refresh_compositions_of_food()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  component_id uuid;
  composed_id uuid;
begin
  if public.food_recompute_depth() > 0 then
    return null;
  end if;

  component_id := coalesce(new.food_id, old.food_id);
  for composed_id in
    select parts.food_id
    from public.food_composition_parts parts
    where parts.component_food_id = component_id
  loop
    perform public.recompute_food_nutrients(composed_id);
  end loop;
  return null;
end;
$$;

create or replace function public.recompute_composition_on_part()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.recompute_food_nutrients(new.food_id);
  return null;
end;
$$;

create or replace function public.reject_composition_cycle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    with recursive walk as (
      select new.component_food_id as id
      union
      select parts.component_food_id
      from walk
      join public.food_composition_parts parts on parts.food_id = walk.id
    )
    select 1
    from walk
    where id = new.food_id
  ) then
    raise exception 'a composition cannot include itself';
  end if;
  return new;
end;
$$;

create or replace function public.reject_composed_nutrient_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
begin
  if public.food_recompute_depth() > 0 then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  target_id := coalesce(new.food_id, old.food_id);
  if exists (
    select 1
    from public.food_composition_parts
    where food_id = target_id
  ) then
    raise exception 'a composition''s nutrients come from its parts';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create or replace function public.reject_composition_measure_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.measure is distinct from new.measure
    or old.basis is distinct from new.basis
  then
    if exists (
      select 1
      from public.food_composition_parts
      where food_id = old.id
    ) then
      raise exception 'a composition''s measure and base stay as they were created';
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.reject_composition_part_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'a composition cannot be changed after it is created';
end;
$$;

drop trigger if exists food_nutrients_refresh_compositions on public.food_nutrients;
create trigger food_nutrients_refresh_compositions
  after insert or update or delete on public.food_nutrients
  for each row
  execute function public.refresh_compositions_of_food();

drop trigger if exists food_nutrients_reject_composed_write on public.food_nutrients;
create trigger food_nutrients_reject_composed_write
  before insert or update or delete on public.food_nutrients
  for each row
  execute function public.reject_composed_nutrient_write();

drop trigger if exists food_composition_parts_recompute on public.food_composition_parts;
create trigger food_composition_parts_recompute
  after insert on public.food_composition_parts
  for each row
  execute function public.recompute_composition_on_part();

drop trigger if exists food_composition_parts_reject_cycle on public.food_composition_parts;
create trigger food_composition_parts_reject_cycle
  before insert on public.food_composition_parts
  for each row
  execute function public.reject_composition_cycle();

drop trigger if exists food_composition_parts_reject_update on public.food_composition_parts;
create trigger food_composition_parts_reject_update
  before update on public.food_composition_parts
  for each row
  execute function public.reject_composition_part_update();

drop trigger if exists foods_reject_composition_measure_change on public.foods;
create trigger foods_reject_composition_measure_change
  before update on public.foods
  for each row
  execute function public.reject_composition_measure_change();

create or replace function public.create_food_composition(
  p_name text,
  p_measure text,
  p_basis text,
  p_parts jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_food_id uuid;
  v_parts jsonb := coalesce(p_parts, '[]'::jsonb);
  part_count int;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if p_measure not in ('g', 'ml', 'unit') or p_basis not in ('per_100', 'per_kg') then
    raise exception 'measure or basis is not valid';
  end if;
  if p_basis = 'per_kg' and p_measure <> 'g' then
    raise exception 'per kilogram is only for grams';
  end if;
  if char_length(btrim(p_name)) = 0 then
    raise exception 'a food needs a name';
  end if;
  if jsonb_typeof(v_parts) <> 'array' then
    raise exception 'a composition needs at least two foods';
  end if;

  select count(*)
  into part_count
  from jsonb_to_recordset(v_parts) as x(food_id uuid, amount numeric);

  if part_count < 2 then
    raise exception 'a composition needs at least two foods';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(v_parts) as x(food_id uuid, amount numeric)
    where x.food_id is null
  ) then
    raise exception 'a part needs a food';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(v_parts) as x(food_id uuid, amount numeric)
    group by x.food_id
    having count(*) > 1
  ) then
    raise exception 'each food can be included once';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(v_parts) as x(food_id uuid, amount numeric)
    where x.amount is null or x.amount <= 0
  ) then
    raise exception 'a part amount must be greater than zero';
  end if;

  insert into public.foods (user_id, name, measure, basis)
  values (auth.uid(), btrim(p_name), p_measure, p_basis)
  returning id into v_food_id;

  if exists (
    select 1
    from jsonb_to_recordset(v_parts) as x(food_id uuid, amount numeric)
    where x.food_id = v_food_id
  ) then
    raise exception 'a composition cannot include itself';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(v_parts) as x(food_id uuid, amount numeric)
    where not exists (
      select 1
      from public.foods f
      where f.id = x.food_id
        and f.user_id = auth.uid()
        and not f.is_other
    )
  ) then
    raise exception 'that food is not in your catalog';
  end if;

  insert into public.food_composition_parts (food_id, component_food_id, amount)
  select v_food_id, x.food_id, x.amount
  from jsonb_to_recordset(v_parts) as x(food_id uuid, amount numeric);

  return v_food_id;
end;
$$;

create or replace function public.delete_food(p_food_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.foods
    where id = p_food_id
      and user_id = auth.uid()
  ) then
    raise exception 'food not found';
  end if;
  if exists (select 1 from public.intakes where food_id = p_food_id) then
    raise exception 'a food that has been logged cannot be deleted';
  end if;
  if exists (
    select 1
    from public.food_composition_parts
    where component_food_id = p_food_id
  ) then
    raise exception 'a food that is part of a composition cannot be deleted';
  end if;
  delete from public.foods where id = p_food_id;
end;
$$;

revoke all on function public.food_recompute_depth() from public, anon, authenticated;
revoke all on function public.recompute_food_nutrients(uuid) from public, anon, authenticated;
revoke all on function public.refresh_compositions_of_food() from public, anon, authenticated;
revoke all on function public.recompute_composition_on_part() from public, anon, authenticated;
revoke all on function public.reject_composition_cycle() from public, anon, authenticated;
revoke all on function public.reject_composed_nutrient_write() from public, anon, authenticated;
revoke all on function public.reject_composition_measure_change() from public, anon, authenticated;
revoke all on function public.reject_composition_part_update() from public, anon, authenticated;
revoke all on function public.create_food_composition(text, text, text, jsonb) from public, anon;

grant execute on function public.create_food_composition(text, text, text, jsonb) to authenticated;

insert into public.features (id, tab, title, summary, body, sort_order, published_at)
values (
  'a1000001-0001-4000-8000-000000000004',
  'diet',
  'Food compositions',
  'Build a catalog food from other foods.',
  'In the food catalog, add a composition: pick foods you already have and how much of each makes up one base (one unit, 100 g, 100 ml, or 1 kg). Echo combines their nutrients into a normal catalog food you can log. The parts stay on it, and the info button shows what went in. You cannot delete a food that is still a part of a composition.',
  40,
  '2026-12-13T00:00:00Z'
)
on conflict (id) do nothing;
