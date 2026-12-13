import type { Lift } from './gym'

/** Append source lifts that are not already present, preserving order. */
export function mergeLiftLists(primary: Lift[], extra: Lift[]): Lift[] {
  const seen = new Set(primary.map((lift) => lift.id))
  const out = primary.slice()
  for (const lift of extra) {
    if (seen.has(lift.id)) continue
    seen.add(lift.id)
    out.push(lift)
  }
  return out
}

/** Lift ids from a source plan that are missing from the destination. */
export function liftIdsToMerge(existingIds: Iterable<string>, sourceIds: Iterable<string>): string[] {
  const have = new Set(existingIds)
  const out: string[] = []
  const seen = new Set<string>()
  for (const id of sourceIds) {
    if (have.has(id) || seen.has(id)) continue
    seen.add(id)
    out.push(id)
  }
  return out
}
