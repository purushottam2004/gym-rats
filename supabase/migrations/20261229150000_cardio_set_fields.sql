--IDEMPOTENT
-- Cardio sets (treadmill) record time, speed and incline. They keep reps = 1
-- and load_kg = 0, so existing checks and older apps keep working.

alter table public.sets
  add column if not exists minutes numeric check (minutes > 0),
  add column if not exists speed numeric check (speed >= 0),
  add column if not exists incline numeric check (incline >= 0);
