/** Pure set-default helpers (no cross-module runtime imports — keeps node:test happy). */

/** Minimal set fields used to pick reps / kg defaults for Add a set. */
export type SetDefaultSource = {
  attempt: number
  reps: number
  load_kg: number
  created_at: string
}

export type SetLogDefaults = {
  reps: number
  loadKg: number
}

const EMPTY: SetLogDefaults = { reps: 0, loadKg: 0 }

function compareSets(a: SetDefaultSource, b: SetDefaultSource): number {
  if (a.attempt !== b.attempt) return a.attempt - b.attempt
  if (a.created_at < b.created_at) return -1
  if (a.created_at > b.created_at) return 1
  return 0
}

/**
 * Defaults for logging a set:
 * - Prefer the latest earlier set today (attempt &lt; selected, then created_at).
 * - If none (first set of the day / no lower attempt), use the first set from the
 *   nearest earlier day (lowest attempt, then earliest created_at).
 * - Otherwise 0 / 0.
 */
export function setLogDefaults(
  selectedAttempt: number,
  todaySets: readonly SetDefaultSource[],
  priorDaySets: readonly SetDefaultSource[] | null | undefined,
): SetLogDefaults {
  const earlierToday = todaySets
    .filter((set) => set.attempt < selectedAttempt)
    .slice()
    .sort(compareSets)
  const previous = earlierToday[earlierToday.length - 1]
  if (previous) {
    return { reps: previous.reps, loadKg: previous.load_kg }
  }

  if (todaySets.length === 0 && priorDaySets && priorDaySets.length > 0) {
    const prior = priorDaySets.slice().sort(compareSets)[0]
    if (prior) {
      return { reps: prior.reps, loadKg: prior.load_kg }
    }
  }

  return EMPTY
}
