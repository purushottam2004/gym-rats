--IDEMPOTENT
-- Account deletion, called only by the delete_account Edge Function.
-- One account is shared by Echo, Threads, Assets, Diary and Forge, so this
-- removes the account's data in all of them. Things other people rely on stay:
-- a group with other members moves to the longest-standing one, a catalogue food
-- somebody else uses moves to that person, and lifts are a shared catalogue.

-- The stored files to remove. Read this before deleting the rows: role and group
-- pictures are filed under the role's or group's id.
create or replace function public.account_storage_objects(p_user uuid)
returns table (bucket_id text, name text)
language sql
stable
security definer
set search_path = public
as $$
  select o.bucket_id, o.name
  from storage.objects o
  where (
      o.bucket_id in ('avatars', 'post-images', 'diary-files')
      and (storage.foldername(o.name))[1] = p_user::text
    )
    or (
      o.bucket_id = 'role-images'
      and (storage.foldername(o.name))[1] in (
        select r.id::text from public.threads_roles r where r.user_id = p_user
      )
    )
    or (
      o.bucket_id = 'group-avatars'
      and (storage.foldername(o.name))[1] in (
        select g.id::text
        from public.groups g
        where g.creator_id = p_user
          and not exists (
            select 1 from public.group_members m
            where m.group_id = g.id and m.user_id <> p_user
          )
      )
    )
  order by 1, 2;
$$;

create or replace function public.account_delete_data(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user is null then
    raise exception 'a user is required';
  end if;

  update public.groups g
  set creator_id = (
    select m.user_id
    from public.group_members m
    where m.group_id = g.id and m.user_id <> p_user
    order by m.joined_at, m.user_id
    limit 1
  )
  where g.creator_id = p_user
    and exists (
      select 1 from public.group_members m
      where m.group_id = g.id and m.user_id <> p_user
    );
  delete from public.groups where creator_id = p_user;

  delete from public.intakes where user_id = p_user;

  -- Foods somebody else still uses, and the parts those are made of.
  with recursive kept (food_id, owner_id) as (
    select f.id, used.user_id
    from public.foods f
    cross join lateral (
      select i.user_id from public.intakes i where i.food_id = f.id
      union all
      select h.user_id from public.habits h
      where h.food_id = f.id and h.user_id <> p_user
      union all
      select whole.user_id
      from public.food_composition_parts part
      join public.foods whole on whole.id = part.food_id
      where part.component_food_id = f.id and whole.user_id <> p_user
      limit 1
    ) used
    where f.user_id = p_user
    union
    select component.id, kept.owner_id
    from kept
    join public.food_composition_parts part on part.food_id = kept.food_id
    join public.foods component on component.id = part.component_food_id
    where component.user_id = p_user
  )
  update public.foods f
  set user_id = heir.owner_id
  from (
    select distinct on (food_id) food_id, owner_id
    from kept
    order by food_id, owner_id
  ) heir
  where f.id = heir.food_id;

  delete from public.habits where user_id = p_user;

  -- Parts go first: a part blocks deleting its food, and a composition's
  -- nutrients cannot be deleted while its parts are there.
  delete from public.food_composition_parts part
  using public.foods f
  where f.id = part.food_id and f.user_id = p_user;
  delete from public.foods where user_id = p_user;

  -- A thread with children cannot be deleted, so go from the leaves up.
  loop
    delete from public.threads t
    where t.user_id = p_user
      and not exists (select 1 from public.threads child where child.parent_id = t.id);
    exit when not found;
  end loop;

  delete from public.diary_notes where user_id = p_user;
  delete from public.diary_workspaces where user_id = p_user;

  -- Everything else hangs off public.users, which hangs off auth.users.
  delete from auth.users where id = p_user;
end;
$$;

revoke all on function public.account_storage_objects(uuid) from public, anon, authenticated;
revoke all on function public.account_delete_data(uuid) from public, anon, authenticated;
grant execute on function public.account_storage_objects(uuid) to service_role;
grant execute on function public.account_delete_data(uuid) to service_role;
