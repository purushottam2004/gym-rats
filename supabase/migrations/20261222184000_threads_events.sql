--IDEMPOTENT
-- Threads calendar: per-account events. Days and times are device-local wall clock,
-- like thread deadlines (no time zone). Both times null means an all-day event.
-- A repeating event is one row; the app expands it.

create table if not exists public.threads_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  title text not null,
  notes text not null default '',
  starts_on date not null,
  ends_on date not null,
  start_time time,
  end_time time,
  repeat text not null default 'never',
  repeat_until date,
  remind_minutes int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint threads_events_title_text check (char_length(btrim(title)) > 0),
  constraint threads_events_title_length check (char_length(title) <= 200),
  constraint threads_events_notes_length check (char_length(notes) <= 5000),
  constraint threads_events_times check ((start_time is null) = (end_time is null)),
  constraint threads_events_order check (
    ends_on > starts_on
    or (ends_on = starts_on and (start_time is null or end_time > start_time))
  ),
  constraint threads_events_repeat check (repeat in ('never', 'daily', 'weekly', 'monthly', 'yearly')),
  constraint threads_events_repeat_until check (
    repeat_until is null or (repeat <> 'never' and repeat_until >= starts_on)
  ),
  constraint threads_events_remind check (remind_minutes is null or remind_minutes between 0 and 40320)
);

create index if not exists threads_events_user_start_idx
  on public.threads_events (user_id, starts_on);

alter table public.threads_events enable row level security;

drop policy if exists "Users read own threads events" on public.threads_events;
create policy "Users read own threads events"
  on public.threads_events
  for select
  to authenticated
  using (user_id = auth.uid());

revoke all on table public.threads_events from anon, authenticated;
grant select on table public.threads_events to authenticated;

-- Creates the event when p_id is null, otherwise replaces it.
create or replace function public.threads_save_event(
  p_id uuid,
  p_title text,
  p_notes text,
  p_starts_on date,
  p_ends_on date,
  p_start_time time,
  p_end_time time,
  p_repeat text,
  p_repeat_until date,
  p_remind_minutes int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  saved uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  if p_id is null then
    insert into public.threads_events (
      user_id, title, notes, starts_on, ends_on, start_time, end_time,
      repeat, repeat_until, remind_minutes
    )
    values (
      auth.uid(), btrim(coalesce(p_title, '')), btrim(coalesce(p_notes, '')),
      p_starts_on, p_ends_on, p_start_time, p_end_time,
      p_repeat, p_repeat_until, p_remind_minutes
    )
    returning id into saved;
    return saved;
  end if;

  update public.threads_events
  set
    title = btrim(coalesce(p_title, '')),
    notes = btrim(coalesce(p_notes, '')),
    starts_on = p_starts_on,
    ends_on = p_ends_on,
    start_time = p_start_time,
    end_time = p_end_time,
    repeat = p_repeat,
    repeat_until = p_repeat_until,
    remind_minutes = p_remind_minutes,
    updated_at = now()
  where id = p_id
    and user_id = auth.uid()
  returning id into saved;

  if saved is null then
    raise exception 'Event not found';
  end if;
  return saved;
end;
$$;

create or replace function public.threads_delete_event(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from public.threads_events
  where id = p_id
    and user_id = auth.uid();
  if not found then
    raise exception 'Event not found';
  end if;
end;
$$;

revoke all on function public.threads_save_event(uuid, text, text, date, date, time, time, text, date, int) from public;
revoke all on function public.threads_delete_event(uuid) from public;
grant execute on function public.threads_save_event(uuid, text, text, date, date, time, time, text, date, int) to authenticated;
grant execute on function public.threads_delete_event(uuid) to authenticated;
