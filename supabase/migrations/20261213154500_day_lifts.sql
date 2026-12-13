--IDEMPOTENT
-- One-day lift overlays: show planned lifts on a calendar day without changing
-- the recurring weekday_lifts schedule. Used by "Import schedule" with the
-- weekly-schedule switch off. Always merge-only from the client (PK prevents dupes).

create table if not exists public.day_lifts (
  user_id uuid not null references public.users (id) on delete cascade,
  logged_on date not null,
  lift_id uuid not null references public.lifts (id) on delete cascade,
  position int not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, logged_on, lift_id)
);

create index if not exists day_lifts_user_day_position_idx
  on public.day_lifts (user_id, logged_on, position, created_at);

comment on table public.day_lifts is
  'Lifts shown on one calendar day without writing weekday_lifts. Merge-only imports.';

alter table public.day_lifts enable row level security;

drop policy if exists "Users read own day lifts" on public.day_lifts;
create policy "Users read own day lifts"
  on public.day_lifts
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "Shared users read day lifts" on public.day_lifts;
create policy "Shared users read day lifts"
  on public.day_lifts
  for select
  to authenticated
  using (public.shares_group(user_id));

drop policy if exists "Users insert own day lifts" on public.day_lifts;
create policy "Users insert own day lifts"
  on public.day_lifts
  for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Users update own day lifts" on public.day_lifts;
create policy "Users update own day lifts"
  on public.day_lifts
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Users delete own day lifts" on public.day_lifts;
create policy "Users delete own day lifts"
  on public.day_lifts
  for delete
  to authenticated
  using (user_id = auth.uid());

revoke all on table public.day_lifts from anon, authenticated;
grant select, insert, update, delete on table public.day_lifts to authenticated;
