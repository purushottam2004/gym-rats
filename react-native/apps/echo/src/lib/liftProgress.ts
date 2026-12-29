/** Records and trends from a Lift's logged sets. Pure, so node:test can load it. */
export type HistorySet = {
  id: string
  liftId: string
  day: string
  attempt: number
  reps: number
  loadKg: number
  minutes?: number | null
  speed?: number | null
  incline?: number | null
  createdAt: string
}

export type Session = {
  day: string
  sets: HistorySet[]
  /** Best set of the day: heaviest (least help on assisted lifts), then most reps. */
  best: HistorySet
  /** Estimated one-rep max; plain reps for lifts done without weight. */
  strength: number
  totalKg: number
  record: boolean
}

export type Progress = {
  /** Newest first. */
  sessions: Session[]
  best: HistorySet & { day: string }
  weighted: boolean
  /** Strength change from the first session to the latest, in percent. */
  change: number | null
}

/** On "Assist ..." machines the weight helps you, so less is better. */
export const isAssisted = (liftName: string) => /^assist/i.test(liftName.trim())

export function isBetter(a: HistorySet, b: HistorySet, assisted: boolean): boolean {
  if (a.loadKg !== b.loadKg) return assisted ? a.loadKg < b.loadKg : a.loadKg > b.loadKg
  return a.reps > b.reps
}

export function bestOf(sets: HistorySet[], assisted: boolean): HistorySet | null {
  return sets.reduce<HistorySet | null>(
    (best, set) => (!best || isBetter(set, best, assisted) ? set : best),
    null,
  )
}

/** Epley's formula: joins weight and reps into one comparable number. */
export const estimatedMax = (loadKg: number, reps: number) => loadKg * (1 + reps / 30)

export function liftProgress(sets: HistorySet[], assisted = false): Progress | null {
  if (sets.length === 0) return null
  const weighted = sets.some((set) => set.loadKg > 0)
  const byDay = new Map<string, HistorySet[]>()
  for (const set of sets) byDay.set(set.day, [...(byDay.get(set.day) ?? []), set])

  let record: HistorySet | null = null
  const sessions = [...byDay.keys()].sort().map((day): Session => {
    const rows = byDay
      .get(day)!
      .sort((a, b) => a.attempt - b.attempt || a.createdAt.localeCompare(b.createdAt))
    const best = bestOf(rows, assisted)!
    const beaten = record !== null && isBetter(best, record, assisted)
    if (!record || beaten) record = best
    return {
      day,
      sets: rows,
      best,
      strength: Math.max(...rows.map((set) => (weighted ? estimatedMax(set.loadKg, set.reps) : set.reps))),
      totalKg: rows.reduce((sum, set) => sum + set.loadKg * set.reps, 0),
      record: beaten,
    }
  })

  const first = sessions[0]!.strength
  const last = sessions[sessions.length - 1]!.strength
  return {
    sessions: sessions.reverse(),
    best: record!,
    weighted,
    change: sessions.length > 1 && first > 0 && !assisted ? Math.round((last / first - 1) * 100) : null,
  }
}

export type Cardio = { minutes: number; speed: number; incline: number }

export const isCardio = (liftName: string) => /treadmill/i.test(liftName)

export const DEFAULT_CARDIO: Cardio = { minutes: 15, speed: 4, incline: 8 }

type Row = { attempt: number; minutes?: number | null; speed?: number | null; incline?: number | null }

export function cardioOf(row: Omit<Row, 'attempt'>): Cardio | null {
  return row.minutes == null
    ? null
    : { minutes: row.minutes, speed: row.speed ?? 0, incline: row.incline ?? 0 }
}

export const cardioText = ({ minutes, speed, incline }: Cardio) =>
  `${minutes} min · speed ${speed} · incline ${incline}`

/** An earlier set today, else last time's first set, else the usual walk. */
export function cardioDefaults(attempt: number, today: readonly Row[], prior: readonly Row[]): Cardio {
  const earlier = today.filter((row) => row.attempt < attempt && row.minutes != null)
  const source = earlier.sort((a, b) => b.attempt - a.attempt)[0] ?? prior.find((row) => row.minutes != null)
  return (source && cardioOf(source)) || DEFAULT_CARDIO
}

type Shown = Pick<HistorySet, 'loadKg' | 'reps' | 'minutes' | 'speed' | 'incline'>

export const setText = (set: Shown) =>
  set.minutes != null
    ? cardioText(cardioOf(set)!)
    : set.loadKg > 0 ? `${set.loadKg} kg × ${set.reps}` : `${set.reps} reps`

/** "15 kg × 12, 12, 9 · 12.5 kg × 9": neighbouring sets share their weight. */
export function setsText(sets: Shown[]): string {
  if (sets.some((set) => set.minutes != null)) return sets.map(setText).join(' | ')
  const groups: { loadKg: number; reps: number[] }[] = []
  for (const set of sets) {
    const last = groups[groups.length - 1]
    if (last && last.loadKg === set.loadKg) last.reps.push(set.reps)
    else groups.push({ loadKg: set.loadKg, reps: [set.reps] })
  }
  return groups
    .map(({ loadKg, reps }) =>
      loadKg > 0 ? `${loadKg} kg × ${reps.join(', ')}` : `${reps.join(', ')} reps`,
    )
    .join(' · ')
}

/** The message to show if this set beats everything logged before it. */
export function newRecord(before: HistorySet[], set: HistorySet, assisted: boolean): string | null {
  const best = bestOf(before, assisted)
  return best && isBetter(set, best, assisted) ? `New record: ${setText(set)}` : null
}
