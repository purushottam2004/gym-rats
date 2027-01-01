--IDEMPOTENT
-- Rules for things people post: terms accepted first, reports the admins can act
-- on, and blocking. Blocking works both ways and hides each person from the other.

alter table public.users add column if not exists ugc_terms_accepted_at timestamptz;

create or replace function public.accept_ugc_terms()
returns void
language sql
security definer
set search_path = public
as $$
  update public.users set ugc_terms_accepted_at = coalesce(ugc_terms_accepted_at, now())
  where id = auth.uid();
$$;

-- Seeds and service tasks have no auth.uid() and are let through.
create or replace function public.require_ugc_terms()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not exists (
    select 1 from public.users where id = auth.uid() and ugc_terms_accepted_at is not null
  ) then
    raise exception 'Accept the terms of use before posting. Update Echo, or accept them at echo.sakhismritika.space.';
  end if;
  return new;
end;
$$;

drop trigger if exists posts_require_terms on public.posts;
create trigger posts_require_terms before insert or update of body, image_path on public.posts
  for each row execute function public.require_ugc_terms();
drop trigger if exists post_comments_require_terms on public.post_comments;
create trigger post_comments_require_terms before insert or update of body on public.post_comments
  for each row execute function public.require_ugc_terms();

-- Blocking ------------------------------------------------------------------

create table if not exists public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.users (id) on delete cascade,
  blocked_id uuid not null references public.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);
alter table public.user_blocks enable row level security;

drop policy if exists "Manage your own blocks" on public.user_blocks;
create policy "Manage your own blocks" on public.user_blocks
  for all to authenticated
  using (blocker_id = auth.uid())
  with check (blocker_id = auth.uid());
revoke all on table public.user_blocks from anon, authenticated;
grant select, insert, delete on table public.user_blocks to authenticated;

create or replace function public.blocked_with(other_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = auth.uid() and blocked_id = other_user)
       or (blocker_id = other_user and blocked_id = auth.uid())
  );
$$;

-- Everything shared through a group (profile, logs, habits) goes through this.
create or replace function public.shares_group(other_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members mine
    join public.group_members theirs on theirs.group_id = mine.group_id
    where mine.user_id = auth.uid()
      and theirs.user_id = other_user
  ) and not public.blocked_with(other_user);
$$;

-- Posts and books shared with a group do not go through shares_group.
create or replace function public.can_see_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.posts p
    where p.id = p_post_id
      and not public.blocked_with(p.user_id)
      and (
        p.user_id = auth.uid()
        or (
          exists (
            select 1 from public.post_audiences a
            where a.post_id = p.id and a.kind = 'profile'
          )
          and public.shares_group(p.user_id)
        )
        or exists (
          select 1
          from public.post_audiences a
          join public.group_members author_member
            on author_member.group_id = a.group_id
           and author_member.user_id = p.user_id
          where a.post_id = p.id
            and a.kind = 'group'
            and public.is_group_member(a.group_id)
        )
      )
  );
$$;

create or replace function public.can_see_book(p_book_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.books b
    where b.id = p_book_id
      and not public.blocked_with(b.user_id)
      and (
        b.user_id = (select auth.uid())
        or (
          exists (
            select 1 from public.book_audiences a
            where a.book_id = b.id and a.kind = 'profile'
          )
          and public.shares_group(b.user_id)
        )
        or exists (
          select 1
          from public.book_audiences a
          join public.group_members author_member
            on author_member.group_id = a.group_id
           and author_member.user_id = b.user_id
          where a.book_id = b.id
            and a.kind = 'group'
            and public.is_group_member(a.group_id)
        )
      )
  );
$$;

drop policy if exists "Read comments on a visible post" on public.post_comments;
create policy "Read comments on a visible post" on public.post_comments
  for select to authenticated
  using (public.can_see_post(post_id) and not public.blocked_with(user_id));
drop policy if exists "Read reactions on a visible post" on public.post_reactions;
create policy "Read reactions on a visible post" on public.post_reactions
  for select to authenticated
  using (public.can_see_post(post_id) and not public.blocked_with(user_id));

-- A blocked person's name is hidden by the rules above, so the list comes from here.
create or replace function public.list_blocked()
returns table (user_id uuid, display_name text, avatar_path text)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.display_name, u.avatar_path
  from public.user_blocks b
  join public.users u on u.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

-- Reports -------------------------------------------------------------------

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.users (id) on delete set null,
  reported_user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('post', 'comment', 'user')),
  target_id uuid not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  -- What was reported, kept in case the author edits or deletes it.
  excerpt text,
  image_path text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolution text check (resolution in ('removed', 'dismissed'))
);
create unique index if not exists content_reports_one_open
  on public.content_reports (reporter_id, kind, target_id) where resolved_at is null;
-- No policies: reports are written and read only through the functions below.
alter table public.content_reports enable row level security;
revoke all on table public.content_reports from anon, authenticated;

create or replace function public.report_content(p_kind text, p_target uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_excerpt text;
  v_image text;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;

  if p_kind = 'post' then
    select user_id, body, image_path into v_user, v_excerpt, v_image
    from public.posts where id = p_target and public.can_see_post(id);
  elsif p_kind = 'comment' then
    select user_id, body into v_user, v_excerpt
    from public.post_comments where id = p_target and public.can_see_post(post_id);
  elsif p_kind = 'user' then
    -- Group membership itself, so that someone already blocked can be reported.
    select u.id, u.display_name into v_user, v_excerpt
    from public.users u
    where u.id = p_target and exists (
      select 1
      from public.group_members mine
      join public.group_members theirs on theirs.group_id = mine.group_id
      where mine.user_id = auth.uid() and theirs.user_id = u.id
    );
  end if;

  if v_user is null or v_user = auth.uid() then
    raise exception 'That cannot be reported';
  end if;

  insert into public.content_reports
    (reporter_id, reported_user_id, kind, target_id, reason, excerpt, image_path)
  values (auth.uid(), v_user, p_kind, p_target, btrim(p_reason), v_excerpt, v_image)
  on conflict (reporter_id, kind, target_id) where resolved_at is null do nothing;
end;
$$;

create or replace function public.list_reports()
returns table (
  id uuid, kind text, reason text, excerpt text, image_path text,
  reporter_name text, reported_name text, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  return query
    select r.id, r.kind, r.reason, r.excerpt, r.image_path,
      reporter.display_name, reported.display_name, r.created_at
    from public.content_reports r
    left join public.users reporter on reporter.id = r.reporter_id
    join public.users reported on reported.id = r.reported_user_id
    where r.resolved_at is null
    order by r.created_at;
end;
$$;

-- p_remove deletes the reported post or comment. Every open report on it closes.
create or replace function public.resolve_report(p_report uuid, p_remove boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.content_reports;
begin
  if not public.is_admin() then
    raise exception 'Admins only';
  end if;
  select * into v from public.content_reports where id = p_report and resolved_at is null;
  if not found then
    return;
  end if;
  if p_remove and v.kind = 'post' then
    delete from public.posts where id = v.target_id;
  elsif p_remove and v.kind = 'comment' then
    delete from public.post_comments where id = v.target_id;
  elsif p_remove then
    raise exception 'A person is removed from the Supabase dashboard';
  end if;
  update public.content_reports
  set resolved_at = now(), resolution = case when p_remove then 'removed' else 'dismissed' end
  where kind = v.kind and target_id = v.target_id and resolved_at is null
    and (p_remove or id = p_report);
end;
$$;

-- So that removing a reported post can remove its picture too.
drop policy if exists "Admins delete post images" on storage.objects;
create policy "Admins delete post images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-images' and public.is_admin());

revoke all on function public.accept_ugc_terms() from public, anon;
revoke all on function public.require_ugc_terms() from public, anon, authenticated;
revoke all on function public.blocked_with(uuid) from public, anon;
revoke all on function public.list_blocked() from public, anon;
revoke all on function public.report_content(text, uuid, text) from public, anon;
revoke all on function public.list_reports() from public, anon;
revoke all on function public.resolve_report(uuid, boolean) from public, anon;
grant execute on function public.accept_ugc_terms() to authenticated;
grant execute on function public.blocked_with(uuid) to authenticated;
grant execute on function public.list_blocked() to authenticated;
grant execute on function public.report_content(text, uuid, text) to authenticated;
grant execute on function public.list_reports() to authenticated;
grant execute on function public.resolve_report(uuid, boolean) to authenticated;
