/** Pure Habit schedule / progress helpers (no cross-module runtime imports — keeps node:test happy). */

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6

export type HabitRecurrence = 'per_day' | 'per_week'

export type HabitFoodLink = {
  id: string
  name: string
  measure: string
}

export type HabitSection = {
  id: string
  name: string
  sort_order: number
}

export type Habit = {
  id: string
  name: string
  recurrence: HabitRecurrence
  frequency: number
  weekdays: Weekday[]
  sort_order: number
  active: boolean
  /** Optional named group; null → "Other habits". */
  section_id: string | null
  /** Optional Diet link: completing logs this Food. */
  food_id: string | null
  food_amount: number | null
  food: HabitFoodLink | null
  /** Owner-device local reminders. */
  remind_enabled: boolean
  /** First reminder hour/minute (local); null when reminders off. */
  remind_first_time: { hour: number; minute: number } | null
  /** Follow-up interval in minutes while incomplete; null = first only. */
  remind_every_minutes: number | null
}

export type HabitDayCount = {
  habit_id: string
  logged_on: string
  count: number
  /** When this Habit first hit its target for the window including logged_on. */
  completed_at: string | null
}

function localDateFromParts(year: number, monthIndex: number, day: number): string {
  const date = new Date(year, monthIndex, day)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function shiftDate(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + days)
  return localDateFromParts(date.getFullYear(), date.getMonth(), date.getDate())
}

function weekdayFromDay(iso: string): Weekday {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year, month - 1, day).getDay() as Weekday
}

/** Monday (local) of the Mon–Sun week that contains `iso` (YYYY-MM-DD). */
export function mondayOfWeek(iso: string): string {
  const weekday = weekdayFromDay(iso) // 0=Sun … 6=Sat
  const daysFromMonday = weekday === 0 ? 6 : weekday - 1
  return shiftDate(iso, -daysFromMonday)
}

/** Inclusive Mon–Sun dates for the week containing `iso`. */
export function weekDates(iso: string): string[] {
  const monday = mondayOfWeek(iso)
  return Array.from({ length: 7 }, (_, i) => shiftDate(monday, i))
}

export function isHabitDueOnDay(habit: Pick<Habit, 'recurrence' | 'weekdays'>, day: string): boolean {
  if (habit.recurrence === 'per_week') return true
  const weekday = weekdayFromDay(day)
  return habit.weekdays.includes(weekday)
}

export function habitTarget(habit: Pick<Habit, 'frequency'>): number {
  return habit.frequency
}

/** Done toward the target shown on `day` (day count or Mon–Sun sum). */
export function habitDoneOnDay(
  habit: Pick<Habit, 'id' | 'recurrence'>,
  counts: HabitDayCount[],
  day: string,
): number {
  if (habit.recurrence === 'per_day') {
    const row = counts.find((c) => c.habit_id === habit.id && c.logged_on === day)
    return row?.count ?? 0
  }
  const days = new Set(weekDates(day))
  let total = 0
  for (const row of counts) {
    if (row.habit_id === habit.id && days.has(row.logged_on)) {
      total += row.count
    }
  }
  return total
}

export function habitComplete(habit: Pick<Habit, 'frequency'>, done: number): boolean {
  return done >= habit.frequency
}

/**
 * Next frequency slot for a Habit-linked Diet intake.
 * Existing indices must already be contiguous 1..n (or empty).
 */
export function nextHabitFrequencyIndex(existingIndices: number[]): number {
  let max = 0
  for (const index of existingIndices) {
    if (index > max) max = index
  }
  return max + 1
}

/**
 * After deleting the intake at `deletedIndex`, remapping remaining slots to stay 1..n.
 * Habit swipe −1 deletes the highest index; Diet may delete any slot.
 */
export function remapHabitFrequencyIndicesAfterDelete(
  existingIndices: number[],
  deletedIndex: number,
): number[] {
  return existingIndices
    .filter((index) => index !== deletedIndex)
    .map((index) => (index > deletedIndex ? index - 1 : index))
    .sort((a, b) => a - b)
}

export type HabitDayRow = {
  habit: Habit
  done: number
  target: number
  complete: boolean
  /** ISO timestamp when the Habit reached its target for this Day's window. */
  completed_at: string | null
}

/** Active habits due on `day`, in user sort order, with progress for that day. */
export function habitRowsForDay(
  habits: Habit[],
  counts: HabitDayCount[],
  day: string,
): HabitDayRow[] {
  return habits
    .filter((habit) => habit.active && isHabitDueOnDay(habit, day))
    .slice()
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
      return a.name.localeCompare(b.name)
    })
    .map((habit) => {
      const done = habitDoneOnDay(habit, counts, day)
      const target = habitTarget(habit)
      const complete = habitComplete(habit, done)
      return {
        habit,
        done,
        target,
        complete,
        completed_at: habitCompletedAtStamp(habit, counts, day, complete),
      }
    })
}

function habitCompletedAtStamp(
  habit: Pick<Habit, 'id' | 'recurrence'>,
  counts: HabitDayCount[],
  day: string,
  complete: boolean,
): string | null {
  if (!complete) return null
  if (habit.recurrence === 'per_day') {
    return counts.find((row) => row.habit_id === habit.id && row.logged_on === day)?.completed_at ?? null
  }
  const days = new Set(weekDates(day))
  let latest: string | null = null
  let latestMs = -1
  for (const row of counts) {
    if (row.habit_id !== habit.id || !days.has(row.logged_on) || !row.completed_at) continue
    const ms = new Date(row.completed_at).getTime()
    if (Number.isNaN(ms)) continue
    if (ms >= latestMs) {
      latestMs = ms
      latest = row.completed_at
    }
  }
  return latest
}

function clearWeekCompletedAtLocal(
  counts: HabitDayCount[],
  habitId: string,
  day: string,
): HabitDayCount[] {
  const days = new Set(weekDates(day))
  return counts.map((row) =>
    row.habit_id === habitId && days.has(row.logged_on) ? { ...row, completed_at: null } : row,
  )
}

/**
 * Pure local patch for an absolute day count (clamped at 0).
 * Mirrors `setHabitDayCount` completion / `completed_at` rules for optimistic UI.
 */
export function applyHabitDayCountAbsolute(input: {
  habit: Pick<Habit, 'id' | 'recurrence' | 'frequency'>
  counts: HabitDayCount[]
  day: string
  count: number
  /** ISO stamp when first crossing complete; defaults to `Date.now()`. */
  nowIso?: string
}): HabitDayCount[] {
  const next = Math.max(0, Math.floor(input.count))
  const existing = input.counts.find(
    (row) => row.habit_id === input.habit.id && row.logged_on === input.day,
  )
  const nowIso = input.nowIso ?? new Date().toISOString()

  let withoutDay = input.counts.filter(
    (row) => !(row.habit_id === input.habit.id && row.logged_on === input.day),
  )

  if (next === 0) {
    if (input.habit.recurrence === 'per_week') {
      if (!habitComplete(input.habit, habitDoneOnDay(input.habit, withoutDay, input.day))) {
        withoutDay = clearWeekCompletedAtLocal(withoutDay, input.habit.id, input.day)
      }
    }
    return withoutDay
  }

  const provisional: HabitDayCount[] = [
    ...withoutDay,
    {
      habit_id: input.habit.id,
      logged_on: input.day,
      count: next,
      completed_at: existing?.completed_at ?? null,
    },
  ]
  const willComplete = habitComplete(
    input.habit,
    habitDoneOnDay(input.habit, provisional, input.day),
  )

  let completedAt: string | null = null
  if (willComplete) {
    completedAt = existing?.completed_at ?? nowIso
  } else if (input.habit.recurrence === 'per_week') {
    withoutDay = clearWeekCompletedAtLocal(withoutDay, input.habit.id, input.day)
  }

  return [
    ...withoutDay,
    {
      habit_id: input.habit.id,
      logged_on: input.day,
      count: next,
      completed_at: completedAt,
    },
  ]
}

/** Pure local ±delta on one habit's day count for optimistic swipe UI. */
export function applyHabitDayCountDelta(input: {
  habit: Pick<Habit, 'id' | 'recurrence' | 'frequency'>
  counts: HabitDayCount[]
  day: string
  delta: number
  nowIso?: string
}): HabitDayCount[] {
  const current =
    input.counts.find((row) => row.habit_id === input.habit.id && row.logged_on === input.day)
      ?.count ?? 0
  return applyHabitDayCountAbsolute({
    habit: input.habit,
    counts: input.counts,
    day: input.day,
    count: current + input.delta,
    nowIso: input.nowIso,
  })
}

export const OTHER_HABITS_SECTION_ID = '__other_habits__'

export type HabitSectionCard = {
  /** Named section id, or `OTHER_HABITS_SECTION_ID` for unsectioned habits. */
  key: string
  title: string
  rows: HabitDayRow[]
}

/**
 * Day view cards: named sections (with due habits) in section order,
 * then an "Other habits" card for unsectioned / orphaned rows.
 */
export function habitSectionCardsForDay(
  habits: Habit[],
  sections: HabitSection[],
  counts: HabitDayCount[],
  day: string,
): HabitSectionCard[] {
  const rows = habitRowsForDay(habits, counts, day)
  const sectionOrder = sections
    .slice()
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
      return a.name.localeCompare(b.name)
    })
  const knownIds = new Set(sectionOrder.map((section) => section.id))
  const cards: HabitSectionCard[] = []

  for (const section of sectionOrder) {
    const sectionRows = rows.filter((row) => row.habit.section_id === section.id)
    if (sectionRows.length === 0) continue
    cards.push({ key: section.id, title: section.name, rows: sectionRows })
  }

  const otherRows = rows.filter(
    (row) => row.habit.section_id == null || !knownIds.has(row.habit.section_id),
  )
  if (otherRows.length > 0) {
    cards.push({
      key: OTHER_HABITS_SECTION_ID,
      title: 'Other habits',
      rows: otherRows,
    })
  }

  return cards
}

/** Manage / edit grouping: every section (even empty), then Other habits. */
export function habitManageGroups(
  habits: Habit[],
  sections: HabitSection[],
): { key: string; title: string; habits: Habit[] }[] {
  const active = habits
    .filter((habit) => habit.active)
    .slice()
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
      return a.name.localeCompare(b.name)
    })
  const sectionOrder = sections
    .slice()
    .sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
      return a.name.localeCompare(b.name)
    })
  const knownIds = new Set(sectionOrder.map((section) => section.id))
  const groups = sectionOrder.map((section) => ({
    key: section.id,
    title: section.name,
    habits: active.filter((habit) => habit.section_id === section.id),
  }))
  groups.push({
    key: OTHER_HABITS_SECTION_ID,
    title: 'Other habits',
    habits: active.filter(
      (habit) => habit.section_id == null || !knownIds.has(habit.section_id),
    ),
  })
  return groups
}

/** How one calendar day reads on the Habit progress page. */
export type HabitHistoryDayStatus =
  | 'done'
  | 'partial'
  | 'missed'
  /** Scheduled today, not finished yet. */
  | 'pending'
  /** Not scheduled, or a weekly Habit's day with nothing logged. */
  | 'rest'
  /** Before the Habit started, or after today. */
  | 'outside'

export type HabitHistoryDay = {
  date: string
  status: HabitHistoryDayStatus
}

export type HabitHistoryWeek = {
  /** Seven cells, Monday first; null pads days of the neighbouring months. */
  days: (HabitHistoryDay | null)[]
  /** Weekly Habits: the Mon–Sun week reached the target. */
  met: boolean
}

export type HabitHistoryMonth = {
  /** YYYY-MM */
  key: string
  doneDays: number
  weeks: HabitHistoryWeek[]
}

export type HabitStreak = {
  length: number
  from: string | null
  to: string | null
}

export type HabitHistory = {
  /** Streak length is counted in scheduled days, or in weeks for weekly Habits. */
  unit: 'day' | 'week'
  best: HabitStreak
  current: number
  /** Green days on the calendar. */
  doneDays: number
  /** Newest month first. */
  months: HabitHistoryMonth[]
}

/**
 * Streaks and month grids for one Habit, judged against its current schedule.
 * Days it is not scheduled never break a run, and neither does an unfinished
 * today (or an unfinished current week).
 */
export function habitHistory(input: {
  habit: Pick<Habit, 'id' | 'recurrence' | 'frequency' | 'weekdays'>
  counts: HabitDayCount[]
  /** Local date the Habit was created; earlier logged days move the start back. */
  createdOn: string
  today: string
}): HabitHistory {
  const { habit, today } = input
  const weekly = habit.recurrence === 'per_week'

  const byDay = new Map<string, number>()
  let start = input.createdOn < today ? input.createdOn : today
  for (const row of input.counts) {
    if (row.habit_id !== habit.id || !(row.count > 0) || row.logged_on > today) continue
    byDay.set(row.logged_on, row.count)
    if (row.logged_on < start) start = row.logged_on
  }

  const weekMet = (day: string) =>
    weekly && weekDates(day).reduce((sum, date) => sum + (byDay.get(date) ?? 0), 0) >= habit.frequency

  function statusOf(date: string): HabitHistoryDayStatus {
    if (date > today) return 'outside'
    const count = byDay.get(date) ?? 0
    if (count > 0) return weekly || habitComplete(habit, count) ? 'done' : 'partial'
    if (date < start) return 'outside'
    if (weekly || !isHabitDueOnDay(habit, date)) return 'rest'
    return date === today ? 'pending' : 'missed'
  }

  let best: HabitStreak = { length: 0, from: null, to: null }
  let run: HabitStreak = { length: 0, from: null, to: null }
  function extend(from: string, to: string) {
    run = { length: run.length + 1, from: run.from ?? from, to }
    // `>=` so that of two equal runs the newer one is shown.
    if (run.length >= best.length) best = run
  }
  function reset() {
    run = { length: 0, from: null, to: null }
  }

  if (weekly) {
    const thisWeek = mondayOfWeek(today)
    for (let monday = mondayOfWeek(start); monday <= thisWeek; monday = shiftDate(monday, 7)) {
      const sunday = shiftDate(monday, 6)
      if (weekMet(monday)) extend(monday, sunday < today ? sunday : today)
      else if (monday !== thisWeek) reset()
    }
  } else {
    for (let date = start; date <= today; date = shiftDate(date, 1)) {
      if (!isHabitDueOnDay(habit, date)) continue
      if (habitComplete(habit, byDay.get(date) ?? 0)) extend(date, date)
      else if (date !== today) reset()
    }
  }

  const months: HabitHistoryMonth[] = []
  let doneDays = 0
  let [year, month] = start.split('-').map(Number)
  const [endYear, endMonth] = today.split('-').map(Number)
  while (year < endYear || (year === endYear && month <= endMonth)) {
    const length = new Date(year, month, 0).getDate()
    const first = localDateFromParts(year, month - 1, 1)
    const cells: (HabitHistoryDay | null)[] = Array.from(
      { length: (weekdayFromDay(first) + 6) % 7 },
      () => null,
    )
    let monthDone = 0
    for (let day = 0; day < length; day += 1) {
      const date = shiftDate(first, day)
      const status = statusOf(date)
      if (status === 'done') monthDone += 1
      cells.push({ date, status })
    }
    while (cells.length % 7 !== 0) cells.push(null)

    const weeks: HabitHistoryWeek[] = []
    for (let i = 0; i < cells.length; i += 7) {
      const days = cells.slice(i, i + 7)
      const anyDay = days.find((cell) => cell != null)
      // A week across two months is marked once: in the later month if that card exists.
      const markHere =
        days[6] != null ||
        (anyDay != null && weekDates(anyDay.date)[6].slice(0, 7) > today.slice(0, 7))
      weeks.push({ days, met: Boolean(anyDay && markHere && weekMet(anyDay.date)) })
    }

    months.unshift({ key: first.slice(0, 7), doneDays: monthDone, weeks })
    doneDays += monthDone
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }

  return { unit: weekly ? 'week' : 'day', best, current: run.length, doneDays, months }
}
