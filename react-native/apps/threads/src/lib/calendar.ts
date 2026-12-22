/** Pure calendar helpers (no runtime imports, so node:test can load this file). */

export const REPEATS = ['never', 'daily', 'weekly', 'monthly', 'yearly'] as const
export type Repeat = (typeof REPEATS)[number]

export const REPEAT_LABEL: Record<Repeat, string> = {
  never: 'Never',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
}

/** Minutes before the start. All-day events count back from ALL_DAY_REMINDER_HOUR. */
export const TIMED_REMINDERS: { minutes: number | null; label: string }[] = [
  { minutes: null, label: 'None' },
  { minutes: 0, label: 'At start' },
  { minutes: 10, label: '10 min' },
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 hour' },
  { minutes: 1440, label: '1 day' },
]

export const ALL_DAY_REMINDERS: { minutes: number | null; label: string }[] = [
  { minutes: null, label: 'None' },
  { minutes: 0, label: 'That day, 9 am' },
  { minutes: 1440, label: 'Day before, 9 am' },
]

export const ALL_DAY_REMINDER_HOUR = 9
export const EVENT_TITLE_MAX = 200
export const EVENT_NOTES_MAX = 5000
/** iOS keeps 64 pending local notifications per app; leave room for thread deadlines. */
export const MAX_EVENT_REMINDERS = 30
const REMINDER_HORIZON_DAYS = 400

export type CalendarEvent = {
  id: string
  title: string
  notes: string
  /** YYYY-MM-DD, device-local wall clock. */
  startsOn: string
  endsOn: string
  /** HH:MM. Both times null means all day. */
  startTime: string | null
  endTime: string | null
  repeat: Repeat
  repeatUntil: string | null
  remindMinutes: number | null
}

export type Occurrence = {
  event: CalendarEvent
  startsOn: string
  endsOn: string
}

export function isRepeat(value: string): value is Repeat {
  return (REPEATS as readonly string[]).includes(value)
}

const DAY_MS = 86_400_000

function utc(day: string): number {
  const [year, month, date] = day.split('-').map(Number)
  return Date.UTC(year, month - 1, date)
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addDays(day: string, count: number): string {
  return fromUtc(utc(day) + count * DAY_MS)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / DAY_MS)
}

/** First day of the month `delta` months away from the month holding `day`. */
export function shiftMonth(day: string, delta: number): string {
  const [year, month] = day.split('-').map(Number)
  return fromUtc(Date.UTC(year, month - 1 + delta, 1))
}

/** Six weeks covering the month of `day`. firstWeekday: 0 = Sunday, 1 = Monday. */
export function monthGrid(day: string, firstWeekday: number): string[] {
  const first = shiftMonth(day, 0)
  const lead = (new Date(utc(first)).getUTCDay() - firstWeekday + 7) % 7
  const start = addDays(first, -lead)
  return Array.from({ length: 42 }, (_, index) => addDays(start, index))
}

/** The date `steps` months after `day`, or null when that month has no such date. */
function addMonthsExact(day: string, steps: number): string | null {
  const [year, month, date] = day.split('-').map(Number)
  const target = new Date(Date.UTC(year, month - 1 + steps, date))
  return target.getUTCDate() === date ? target.toISOString().slice(0, 10) : null
}

function startsBetween(event: CalendarEvent, from: string, to: string): string[] {
  const last = event.repeatUntil && event.repeatUntil < to ? event.repeatUntil : to
  if (event.repeat === 'never') {
    return event.startsOn >= from && event.startsOn <= to ? [event.startsOn] : []
  }
  const starts: string[] = []
  if (event.repeat === 'daily' || event.repeat === 'weekly') {
    const step = event.repeat === 'daily' ? 1 : 7
    const skip = Math.max(0, Math.ceil(daysBetween(event.startsOn, from) / step))
    for (let day = addDays(event.startsOn, skip * step); day <= last; day = addDays(day, step)) {
      starts.push(day)
    }
    return starts
  }
  const step = event.repeat === 'monthly' ? 1 : 12
  for (let index = 0; ; index += step) {
    if (shiftMonth(event.startsOn, index) > last) break
    const day = addMonthsExact(event.startsOn, index)
    if (day && day >= from && day <= last) starts.push(day)
  }
  return starts
}

/** Last day the event is visible on: a timed event ending at midnight does not spill over. */
function lastShownDay(event: CalendarEvent, startsOn: string, endsOn: string): string {
  if (event.endTime === '00:00' && endsOn > startsOn) return addDays(endsOn, -1)
  return endsOn
}

function compare(a: Occurrence, b: Occurrence): number {
  return (
    a.startsOn.localeCompare(b.startsOn) ||
    (a.event.startTime ?? '').localeCompare(b.event.startTime ?? '') ||
    a.event.title.localeCompare(b.event.title)
  )
}

/** Every occurrence that touches [from, to], oldest first. All-day sorts before timed. */
export function occurrencesBetween(events: CalendarEvent[], from: string, to: string): Occurrence[] {
  const found: Occurrence[] = []
  for (const event of events) {
    const span = daysBetween(event.startsOn, event.endsOn)
    for (const startsOn of startsBetween(event, addDays(from, -span), to)) {
      const endsOn = addDays(startsOn, span)
      if (lastShownDay(event, startsOn, endsOn) >= from) found.push({ event, startsOn, endsOn })
    }
  }
  return found.sort(compare)
}

export function occursOn(item: Occurrence, day: string): boolean {
  return item.startsOn <= day && day <= lastShownDay(item.event, item.startsOn, item.endsOn)
}

function atLocal(day: string, hour: number, minute: number): Date {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date, hour, minute, 0, 0)
}

function parseTime(value: string): [number, number] {
  const [hour, minute] = value.split(':').map(Number)
  return [hour, minute]
}

export function formatClock(value: string): string {
  return atLocal('2000-01-01', ...parseTime(value)).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** What the agenda shows beside an event on one of its days. */
export function timeLabel(item: Occurrence, day: string, clock = formatClock): string {
  const { startTime, endTime } = item.event
  if (!startTime || !endTime) return 'All day'
  const starts = item.startsOn === day
  const ends = lastShownDay(item.event, item.startsOn, item.endsOn) === day
  if (starts && ends) return `${clock(startTime)} – ${clock(endTime)}`
  if (starts) return `From ${clock(startTime)}`
  if (ends) return `Until ${clock(endTime)}`
  return 'All day'
}

export type EventReminder = {
  identifier: string
  date: Date
  eventId: string
  title: string
  body: string
}

/** The soonest upcoming reminders across all events. */
export function planEventReminders(
  events: CalendarEvent[],
  now: Date,
  limit = MAX_EVENT_REMINDERS,
): EventReminder[] {
  const today = fromUtc(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  const until = addDays(today, REMINDER_HORIZON_DAYS)
  const reminding = events.filter((event) => event.remindMinutes != null)
  return occurrencesBetween(reminding, today, until)
    .map((item) => {
      const { event, startsOn } = item
      const [hour, minute] = event.startTime ? parseTime(event.startTime) : [ALL_DAY_REMINDER_HOUR, 0]
      const start = atLocal(startsOn, hour, minute)
      const date = new Date(start.getTime() - (event.remindMinutes ?? 0) * 60_000)
      const when = atLocal(startsOn, 0, 0).toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
      return {
        identifier: `event:${event.id}:${startsOn}`,
        date,
        eventId: event.id,
        title: event.title,
        body: event.startTime ? `${when} · ${formatClock(event.startTime)}` : `${when} · All day`,
      }
    })
    .filter((reminder) => reminder.date.getTime() > now.getTime())
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, limit)
}

export type EventDraft = {
  title: string
  notes: string
  allDay: boolean
  startsOn: string
  startTime: string
  endsOn: string
  endTime: string
  repeat: Repeat
  repeatUntil: string | null
  remindMinutes: number | null
}

export function normalizeEventDraft(
  draft: EventDraft,
): { ok: true; event: Omit<CalendarEvent, 'id'> } | { ok: false; error: string } {
  const title = draft.title.trim()
  const notes = draft.notes.trim()
  if (!title) return { ok: false, error: 'An event needs a title' }
  if (title.length > EVENT_TITLE_MAX) {
    return { ok: false, error: `A title must be at most ${EVENT_TITLE_MAX} characters` }
  }
  if (notes.length > EVENT_NOTES_MAX) {
    return { ok: false, error: `Notes must be at most ${EVENT_NOTES_MAX} characters` }
  }
  const startKey = draft.allDay ? draft.startsOn : `${draft.startsOn} ${draft.startTime}`
  const endKey = draft.allDay ? draft.endsOn : `${draft.endsOn} ${draft.endTime}`
  if (draft.allDay ? endKey < startKey : endKey <= startKey) {
    return { ok: false, error: 'The end must be after the start' }
  }
  const repeatUntil = draft.repeat === 'never' ? null : draft.repeatUntil
  if (repeatUntil && repeatUntil < draft.startsOn) {
    return { ok: false, error: 'Repeat cannot stop before the first day' }
  }
  return {
    ok: true,
    event: {
      title,
      notes,
      startsOn: draft.startsOn,
      endsOn: draft.endsOn,
      startTime: draft.allDay ? null : draft.startTime,
      endTime: draft.allDay ? null : draft.endTime,
      repeat: draft.repeat,
      repeatUntil,
      remindMinutes: draft.remindMinutes,
    },
  }
}

/** Moving the start keeps the event's length. */
export function moveStart(draft: EventDraft, startsOn: string, startTime: string): EventDraft {
  const minutes = (day: string, time: string) => {
    const [hour, minute] = parseTime(time)
    return utc(day) / 60_000 + hour * 60 + minute
  }
  const length = Math.max(0, minutes(draft.endsOn, draft.endTime) - minutes(draft.startsOn, draft.startTime))
  const end = new Date((minutes(startsOn, startTime) + length) * 60_000).toISOString()
  return { ...draft, startsOn, startTime, endsOn: end.slice(0, 10), endTime: end.slice(11, 16) }
}

/** An event read from the phone's own calendars. Shown, never edited. */
export type DeviceEvent = CalendarEvent & {
  calendarName: string
  color: string | null
  location: string
}

export type DeviceEventInput = {
  id: string
  title: string | null
  startDate: string | Date
  endDate: string | Date
  allDay: boolean
  location?: string | null
}

export function isDeviceEvent(event: CalendarEvent): event is DeviceEvent {
  return 'calendarName' in event
}

const two = (value: number) => String(value).padStart(2, '0')
const localDay = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
const localTime = (date: Date) => `${two(date.getHours())}:${two(date.getMinutes())}`

/**
 * The phone lists every date of a repeating event separately, so each becomes a one-off here.
 * Android stores all-day events as UTC midnights (utcDays); iOS uses local ones.
 */
export function fromDeviceEvent(
  input: DeviceEventInput,
  calendar: { name: string; color: string | null },
  utcDays = false,
): DeviceEvent {
  const start = new Date(input.startDate)
  const end = new Date(input.endDate)
  const day = (date: Date) => (utcDays && input.allDay ? date.toISOString().slice(0, 10) : localDay(date))
  // An all-day end can be the next midnight, so step back before reading its day.
  const last = input.allDay ? new Date(Math.max(start.getTime(), end.getTime() - 1)) : end
  return {
    id: `device:${input.id}:${start.getTime()}`,
    title: input.title?.trim() || '(No title)',
    notes: '',
    startsOn: day(start),
    endsOn: day(last),
    startTime: input.allDay ? null : localTime(start),
    endTime: input.allDay ? null : localTime(end),
    repeat: 'never',
    repeatUntil: null,
    remindMinutes: null,
    calendarName: calendar.name,
    color: calendar.color,
    location: input.location?.trim() ?? '',
  }
}
