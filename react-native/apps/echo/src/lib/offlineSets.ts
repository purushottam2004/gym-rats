/**
 * Lifts that keep working without internet: saved copies of the day and week,
 * and a queue of sets waiting to be sent.
 * Pure module (storage is passed in) so node:test can load it.
 */
import type { Lift, Muscle, SetLog } from './gym'
import type { HistorySet } from './liftProgress'

export type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>

export type PendingSet = {
  /** Also the row id on the server, so sending twice cannot duplicate it. */
  id: string
  userId: string
  liftId: string
  day: string
  attempt: number
  reps: number
  loadKg: number
  minutes?: number | null
  speed?: number | null
  incline?: number | null
  createdAt: string
  /** Set when the server refused it for a reason other than the network. */
  error?: string
}

export type DaySnapshot = { sets: SetLog[]; planned: Lift[] }

export type Catalog = { lifts: Lift[]; muscles: Muscle[] }

/** A lift added without internet. Its id is also the row id on the server. */
export type PendingLift = {
  id: string
  userId: string
  name: string
  muscleId: string | null
  error?: string
}

/** A set deleted here that the server may still have. */
export type PendingDelete = { id: string; userId: string; day: string }

const QUEUE_KEY = 'gymrats.lifts.pendingSets'
const LIFT_QUEUE_KEY = 'gymrats.lifts.pendingLifts'
const DELETE_QUEUE_KEY = 'gymrats.lifts.pendingDeletes'
const CATALOG_KEY = 'gymrats.lifts.catalog'
const dayKey = (userId: string, day: string) => `gymrats.lifts.day.${userId}.${day}`
const weekKey = (userId: string, weekday: number) => `gymrats.lifts.week.${userId}.${weekday}`
const priorKey = (userId: string, liftId: string) => `gymrats.lifts.prior.${userId}.${liftId}`

function read<T>(store: KeyValueStore, key: string): T | null {
  try {
    const raw = store.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(store: KeyValueStore, key: string, value: unknown): void {
  try {
    store.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or blocked: the app still works online.
  }
}

export function pendingSets(store: KeyValueStore): PendingSet[] {
  const list = read<PendingSet[]>(store, QUEUE_KEY)
  return Array.isArray(list) ? list : []
}

export function queueSet(store: KeyValueStore, item: PendingSet): void {
  // Written without the try/catch: a set must never be dropped silently.
  store.setItem(QUEUE_KEY, JSON.stringify([...pendingSets(store), item]))
}

export function removePendingSet(store: KeyValueStore, id: string): void {
  write(store, QUEUE_KEY, pendingSets(store).filter((item) => item.id !== id))
}

export function markPendingSet(store: KeyValueStore, id: string, error: string | undefined): void {
  write(
    store,
    QUEUE_KEY,
    pendingSets(store).map((item) => (item.id === id ? { ...item, error } : item)),
  )
}

export function saveDay(store: KeyValueStore, userId: string, day: string, value: DaySnapshot): void {
  write(store, dayKey(userId, day), value)
}

export function saveWeekday(store: KeyValueStore, userId: string, weekday: number, lifts: Lift[]): void {
  write(store, weekKey(userId, weekday), lifts)
}

/** The saved day, or the weekly plan for a day that was never opened online. */
export function savedDay(
  store: KeyValueStore,
  userId: string,
  day: string,
  weekday: number,
): DaySnapshot | null {
  const snapshot = read<DaySnapshot>(store, dayKey(userId, day))
  if (snapshot) return snapshot
  const planned = read<Lift[]>(store, weekKey(userId, weekday))
  return planned ? { sets: [], planned } : null
}

export function savePriorSets(store: KeyValueStore, userId: string, liftId: string, sets: SetLog[]): void {
  write(store, priorKey(userId, liftId), sets)
}

const historyKey = (userId: string) => `gymrats.lifts.history.${userId}`

export function saveHistory(store: KeyValueStore, userId: string, sets: HistorySet[]): void {
  write(store, historyKey(userId), sets)
}

export function savedHistory(store: KeyValueStore, userId: string): HistorySet[] {
  return read<HistorySet[]>(store, historyKey(userId)) ?? []
}

const asHistory = (item: PendingSet): HistorySet => ({
  id: item.id,
  liftId: item.liftId,
  day: item.day,
  attempt: item.attempt,
  reps: item.reps,
  loadKg: item.loadKg,
  minutes: item.minutes,
  speed: item.speed,
  incline: item.incline,
  createdAt: item.createdAt,
})

/** One lift's sets: saved history plus unsent sets, minus deleted ones. */
export function liftHistory(store: KeyValueStore, userId: string, liftId: string): HistorySet[] {
  const saved = savedHistory(store, userId)
  const have = new Set(saved.map((set) => set.id))
  const gone = new Set(pendingDeletes(store).map((item) => item.id))
  const waiting = pendingSets(store)
    .filter((item) => item.userId === userId && !have.has(item.id))
    .map(asHistory)
  return [...saved, ...waiting].filter((set) => set.liftId === liftId && !gone.has(set.id))
}

/**
 * "Last time" sets for a lift from before `day`, using whichever saved copy is
 * newer: the one fetched for this lift, or the full saved history.
 */
export function savedPriorSets(
  store: KeyValueStore,
  userId: string,
  liftId: string,
  day: string,
): SetLog[] {
  const fetched = (read<SetLog[]>(store, priorKey(userId, liftId)) ?? []).filter(
    (set) => set.logged_on < day,
  )
  const earlier = liftHistory(store, userId, liftId).filter((set) => set.day < day)
  const latest = earlier.reduce((max, set) => (set.day > max ? set.day : max), '')
  if (!latest || (fetched[0] && fetched[0].logged_on >= latest)) return fetched
  const lift = savedCatalog(store).lifts.find((row) => row.id === liftId) ?? {
    id: liftId,
    name: '',
    muscle_id: null,
    image_path: null,
  }
  return earlier
    .filter((set) => set.day === latest)
    .map((set) => ({
      id: set.id,
      attempt: set.attempt,
      reps: set.reps,
      load_kg: set.loadKg,
      minutes: set.minutes,
      speed: set.speed,
      incline: set.incline,
      logged_on: set.day,
      created_at: set.createdAt,
      lift,
    }))
}

function asSetLog(item: PendingSet, lift: Lift): SetLog {
  return {
    id: item.id,
    attempt: item.attempt,
    reps: item.reps,
    load_kg: item.loadKg,
    minutes: item.minutes,
    speed: item.speed,
    incline: item.incline,
    logged_on: item.day,
    created_at: item.createdAt,
    lift,
    pending: item.error ?? 'waiting',
  }
}

function list<T>(store: KeyValueStore, key: string): T[] {
  const value = read<T[]>(store, key)
  return Array.isArray(value) ? value : []
}

export const pendingLifts = (store: KeyValueStore) => list<PendingLift>(store, LIFT_QUEUE_KEY)
export const pendingDeletes = (store: KeyValueStore) => list<PendingDelete>(store, DELETE_QUEUE_KEY)

export function saveCatalog(store: KeyValueStore, value: Partial<Catalog>): void {
  const before = read<Catalog>(store, CATALOG_KEY) ?? { lifts: [], muscles: [] }
  write(store, CATALOG_KEY, { ...before, ...value })
}

/** The saved catalog including lifts not sent yet, by name. */
export function savedCatalog(store: KeyValueStore): Catalog {
  const saved = read<Catalog>(store, CATALOG_KEY) ?? { lifts: [], muscles: [] }
  return { muscles: saved.muscles, lifts: withPendingLifts(store, saved.lifts) }
}

export function withPendingLifts(store: KeyValueStore, lifts: Lift[]): Lift[] {
  const have = new Set(lifts.map((lift) => lift.id))
  const added = pendingLifts(store)
    .filter((item) => !have.has(item.id))
    .map((item) => ({ id: item.id, name: item.name, muscle_id: item.muscleId, image_path: null }))
  return added.length === 0 ? lifts : [...lifts, ...added].sort((a, b) => a.name.localeCompare(b.name))
}

export function queueLift(store: KeyValueStore, item: PendingLift): void {
  const name = item.name.trim().toLowerCase()
  const taken = savedCatalog(store).lifts.some((lift) => lift.name.trim().toLowerCase() === name)
  if (taken) throw new Error('duplicate lift name')
  store.setItem(LIFT_QUEUE_KEY, JSON.stringify([...pendingLifts(store), item]))
}

/** Removes the set here and remembers to delete it on the server too. */
export function deleteSetOffline(store: KeyValueStore, item: PendingDelete): void {
  store.setItem(DELETE_QUEUE_KEY, JSON.stringify([...pendingDeletes(store), item]))
  removePendingSet(store, item.id)
}

/** Server (or saved) sets plus this user's unsent sets for the day. */
export function withPendingSets(
  snapshot: DaySnapshot,
  queue: PendingSet[],
  userId: string,
  day: string,
  deletes: PendingDelete[] = [],
  catalog: Lift[] = [],
): SetLog[] {
  const have = new Set(snapshot.sets.map((set) => set.id))
  const gone = new Set(deletes.map((item) => item.id))
  const lifts = new Map<string, Lift>()
  for (const lift of catalog) lifts.set(lift.id, lift)
  for (const lift of snapshot.planned) lifts.set(lift.id, lift)
  for (const set of snapshot.sets) lifts.set(set.lift.id, set.lift)
  const waiting = queue
    .filter((item) => item.userId === userId && item.day === day && !have.has(item.id))
    .map((item) =>
      asSetLog(
        item,
        lifts.get(item.liftId) ?? { id: item.liftId, name: 'Lift', muscle_id: null, image_path: null },
      ),
    )
  return [...snapshot.sets, ...waiting].filter((set) => !gone.has(set.id))
}

export type SendResult = { ok: true } | { ok: false; offline: boolean; message: string }

/** Sends this user's queue in order. Nothing is removed until the server has it. */
export async function sendPendingSets(
  store: KeyValueStore,
  userId: string,
  send: (item: PendingSet) => Promise<SendResult>,
): Promise<number> {
  let sent = 0
  for (const item of pendingSets(store)) {
    if (item.userId !== userId) continue
    if (!pendingSets(store).some((row) => row.id === item.id)) continue
    const result = await send(item)
    if (result.ok) {
      const snapshot = read<DaySnapshot>(store, dayKey(userId, item.day))
      // Unless it was deleted while on its way; the queued delete handles that.
      if (snapshot && pendingSets(store).some((row) => row.id === item.id)) {
        saveDay(store, userId, item.day, {
          ...snapshot,
          sets: withPendingSets(snapshot, [item], userId, item.day).map((set) => ({
            ...set,
            pending: undefined,
          })),
        })
      }
      const history = savedHistory(store, userId)
      if (!history.some((set) => set.id === item.id)) {
        saveHistory(store, userId, [...history, asHistory(item)])
      }
      removePendingSet(store, item.id)
      sent += 1
    } else if (result.offline) {
      break
    } else {
      markPendingSet(store, item.id, result.message)
    }
  }
  return sent
}

export async function sendPendingDeletes(
  store: KeyValueStore,
  userId: string,
  send: (id: string) => Promise<SendResult>,
): Promise<number> {
  let sent = 0
  for (const item of pendingDeletes(store)) {
    if (item.userId !== userId) continue
    const result = await send(item.id)
    if (!result.ok && result.offline) break
    // A refused delete is dropped, so the set shows again instead of hiding forever.
    if (result.ok) {
      const snapshot = read<DaySnapshot>(store, dayKey(userId, item.day))
      if (snapshot) {
        saveDay(store, userId, item.day, {
          ...snapshot,
          sets: snapshot.sets.filter((set) => set.id !== item.id),
        })
      }
      saveHistory(store, userId, savedHistory(store, userId).filter((set) => set.id !== item.id))
      sent += 1
    }
    write(store, DELETE_QUEUE_KEY, pendingDeletes(store).filter((row) => row.id !== item.id))
  }
  return sent
}

/** `liftId` differs from the queued id when the same name already existed. */
export type LiftSendResult =
  | { ok: true; liftId: string }
  | { ok: false; offline: boolean; message: string }

export async function sendPendingLifts(
  store: KeyValueStore,
  userId: string,
  send: (item: PendingLift) => Promise<LiftSendResult>,
): Promise<number> {
  let sent = 0
  for (const item of pendingLifts(store)) {
    if (item.userId !== userId) continue
    const result = await send(item)
    if (!result.ok && result.offline) break
    const others = pendingLifts(store).filter((row) => row.id !== item.id)
    if (!result.ok) {
      write(store, LIFT_QUEUE_KEY, [...others, { ...item, error: result.message }])
      continue
    }
    if (result.liftId === item.id) {
      const saved = read<Catalog>(store, CATALOG_KEY)?.lifts ?? []
      saveCatalog(store, { lifts: withPendingLifts(store, saved) })
    } else {
      write(
        store,
        QUEUE_KEY,
        pendingSets(store).map((row) =>
          row.liftId === item.id ? { ...row, liftId: result.liftId } : row,
        ),
      )
    }
    write(store, LIFT_QUEUE_KEY, others)
    sent += 1
  }
  return sent
}
