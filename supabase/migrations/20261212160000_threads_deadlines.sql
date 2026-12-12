--IDEMPOTENT
-- Thread deadlines (due day + time) and local reminder settings (like Habits /
-- Books: notify at due time, optional every-N while the thread is not Done).

alter table public.threads
  add column if not exists due_on date;

alter table public.threads
  add column if not exists due_time time;

alter table public.threads
  add column if not exists remind_enabled boolean not null default false;

alter table public.threads
  add column if not exists remind_every_minutes int;

alter table public.threads
  drop constraint if exists threads_deadline_check;

alter table public.threads
  add constraint threads_deadline_check check (
    (due_on is null and due_time is null)
    or (due_on is not null and due_time is not null)
  );

alter table public.threads
  drop constraint if exists threads_remind_settings_check;

alter table public.threads
  add constraint threads_remind_settings_check check (
    (
      remind_enabled = false
      and remind_every_minutes is null
    )
    or (
      remind_enabled = true
      and due_on is not null
      and due_time is not null
      and (
        remind_every_minutes is null
        or remind_every_minutes >= 5
      )
    )
  );

create index if not exists threads_due_on_idx
  on public.threads (user_id, due_on)
  where due_on is not null;

comment on column public.threads.due_on is
  'Optional deadline calendar day (device-local; no time zone).';
comment on column public.threads.due_time is
  'Optional deadline wall-clock time; required when due_on is set.';
comment on column public.threads.remind_enabled is
  'When true, the owner device schedules local notifications at due_time.';
comment on column public.threads.remind_every_minutes is
  'If set, further reminders every N minutes after due while status is not Done (null = due time only).';

create or replace function public.threads_set_deadline(
  p_id uuid,
  p_due_on date,
  p_due_time time,
  p_remind_enabled boolean,
  p_remind_every_minutes int
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  due_day date := p_due_on;
  due_clock time := p_due_time;
  remind boolean := coalesce(p_remind_enabled, false);
  every_n int := p_remind_every_minutes;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  if due_day is null and due_clock is null then
    remind := false;
    every_n := null;
  elsif due_day is null or due_clock is null then
    raise exception 'Deadline needs both a day and a time';
  end if;

  if not remind then
    every_n := null;
  elsif every_n is not null and every_n < 5 then
    raise exception 'Repeat interval must be blank or at least 5 minutes';
  end if;

  if remind and (due_day is null or due_clock is null) then
    raise exception 'Turn on notifications only after setting a deadline';
  end if;

  update public.threads
  set
    due_on = due_day,
    due_time = due_clock,
    remind_enabled = remind,
    remind_every_minutes = every_n
  where id = p_id
    and user_id = auth.uid();

  if not found then
    raise exception 'Thread not found';
  end if;
end;
$$;

revoke all on function public.threads_set_deadline(uuid, date, time, boolean, int) from public;
grant execute on function public.threads_set_deadline(uuid, date, time, boolean, int) to authenticated;
