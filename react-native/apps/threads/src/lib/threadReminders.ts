/** Pure Thread deadline reminder helpers (no native imports — keeps node:test happy). */

export type ReminderTime = {
  hour: number
  minute: number
}

export type ThreadReminderSettings = {
  remind_enabled: boolean
  remind_every_minutes: number | null
}

export type ThreadReminderFire = {
  identifier: string
  date: Date
  index: number
  threadId: string
  day: string
}

const MAX_FIRES_PER_THREAD = 24
/** Cap every-N follow-ups scheduled ahead (same idea as habit reminders). */
export const MAX_EVERY_FOLLOWUPS_SCHEDULED = 2

/** Parse "HH:MM" or "HH:MM:SS" (Postgres time) into hour/minute. */
export function parseReminderTime(raw: string | null | undefined): ReminderTime | null {
  if (raw == null) return null
  const trimmed = raw.trim()
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(trimmed)
  if (!match) return null
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
  return { hour, minute }
}

export function formatReminderTime(time: ReminderTime): string {
  return `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`
}

export function reminderTimeToDate(time: ReminderTime, base = new Date()): Date {
  const next = new Date(base)
  next.setHours(time.hour, time.minute, 0, 0)
  return next
}

export function dateToReminderTime(date: Date): ReminderTime {
  return { hour: date.getHours(), minute: date.getMinutes() }
}

export function formatReminderTimeDisplay(time: ReminderTime, locale?: string): string {
  return reminderTimeToDate(time).toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function parseReminderEveryMinutes(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const value = Number(trimmed)
  if (!Number.isInteger(value) || value < 5) return null
  return value
}

function atLocalTime(isoDay: string, time: ReminderTime): Date {
  const [year, month, day] = isoDay.split('-').map(Number)
  return new Date(year, month - 1, day, time.hour, time.minute, 0, 0)
}

function endOfLocalDay(isoDay: string): Date {
  const [year, month, day] = isoDay.split('-').map(Number)
  return new Date(year, month - 1, day, 23, 59, 59, 999)
}

/**
 * Fire times for one incomplete thread with a deadline + reminders on.
 * Uses due_on + due_time; if overdue relative to today, reminds on today
 * at due_time (or follow-ups after now when every-N is set).
 */
export function planThreadReminderFires(input: {
  threadId: string
  settings: ThreadReminderSettings
  dueOn: string
  dueTime: string
  completed: boolean
  now: Date
  today: string
}): ThreadReminderFire[] {
  const { threadId, settings, dueOn, dueTime, completed, now, today } = input
  if (!settings.remind_enabled || completed) return []
  const time = parseReminderTime(dueTime)
  if (!time) return []

  const fireDay = dueOn < today ? today : dueOn
  if (fireDay < today) return []

  const fires: ThreadReminderFire[] = []
  const firstAt = atLocalTime(fireDay, time)
  const every = settings.remind_every_minutes

  if (firstAt.getTime() > now.getTime()) {
    fires.push({
      identifier: `thread:${threadId}:${fireDay}:0`,
      date: firstAt,
      index: 0,
      threadId,
      day: fireDay,
    })
  }

  if (fireDay !== today || every == null) return fires

  const dayEnd = endOfLocalDay(fireDay)
  let next =
    firstAt.getTime() > now.getTime()
      ? new Date(firstAt.getTime() + every * 60_000)
      : new Date(now.getTime() + every * 60_000)
  let index = firstAt.getTime() > now.getTime() ? 1 : 0
  let scheduledFollowUps = 0
  while (next.getTime() <= dayEnd.getTime() && index < MAX_FIRES_PER_THREAD) {
    if (next.getTime() > now.getTime()) {
      fires.push({
        identifier: `thread:${threadId}:${fireDay}:${index}`,
        date: new Date(next.getTime()),
        index,
        threadId,
        day: fireDay,
      })
      scheduledFollowUps += 1
      if (scheduledFollowUps >= MAX_EVERY_FOLLOWUPS_SCHEDULED) break
      index += 1
    }
    next = new Date(next.getTime() + every * 60_000)
  }

  return fires
}

/** Chip / row label: "No deadline" when unset, otherwise compact date · time. */
export function formatThreadDeadlineLabel(
  dueOn: string | null | undefined,
  dueTime: string | null | undefined,
  locale?: string,
): string {
  if (!dueOn) return 'No deadline'
  const [year, month, day] = dueOn.split('-').map(Number)
  if (!year || !month || !day) return 'No deadline'
  const dateLabel = new Date(year, month - 1, day).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
  })
  const time = parseReminderTime(dueTime)
  if (!time) return dateLabel
  return `${dateLabel} · ${formatReminderTimeDisplay(time, locale)}`
}

/** Normalize deadline + reminder form fields before save. */
export function normalizeThreadDeadlineInput(input: {
  dueOn: string
  dueTime: string
  remindEnabled: boolean
  everyMinutesText: string
}):
  | {
      ok: true
      due_on: null
      due_time: null
      remind_enabled: false
      remind_every_minutes: null
    }
  | {
      ok: true
      due_on: string
      due_time: string
      remind_enabled: boolean
      remind_every_minutes: number | null
    }
  | { ok: false; error: string } {
  const dueOn = input.dueOn.trim()
  const dueTimeRaw = input.dueTime.trim()
  if (!dueOn && !dueTimeRaw && !input.remindEnabled) {
    return {
      ok: true,
      due_on: null,
      due_time: null,
      remind_enabled: false,
      remind_every_minutes: null,
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueOn)) {
    return { ok: false, error: 'Pick a deadline day' }
  }
  const dueTime = parseReminderTime(dueTimeRaw)
  if (!dueTime) {
    return { ok: false, error: 'Deadline time must look like 08:00' }
  }
  if (!input.remindEnabled) {
    return {
      ok: true,
      due_on: dueOn,
      due_time: formatReminderTime(dueTime),
      remind_enabled: false,
      remind_every_minutes: null,
    }
  }
  const everyText = input.everyMinutesText.trim()
  if (!everyText) {
    return {
      ok: true,
      due_on: dueOn,
      due_time: formatReminderTime(dueTime),
      remind_enabled: true,
      remind_every_minutes: null,
    }
  }
  const every = parseReminderEveryMinutes(everyText)
  if (every == null) {
    return {
      ok: false,
      error: 'Repeat interval must be blank or a whole number of minutes, 5 or more',
    }
  }
  return {
    ok: true,
    due_on: dueOn,
    due_time: formatReminderTime(dueTime),
    remind_enabled: true,
    remind_every_minutes: every,
  }
}
