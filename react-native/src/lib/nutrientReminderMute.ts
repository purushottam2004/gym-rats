/**
 * Per-day mute for nutrient reminders (device-local).
 * Does not change nutrient_goals remind_* settings — only skips fires for that calendar day.
 */

export const NUTRIENT_REMINDER_MUTE_STORAGE_KEY = 'gymrats.nutrients.reminderMuteByDay'

/** ISO day → muted nutrient ids. */
export type NutrientReminderMuteByDay = Record<string, string[]>

export function parseNutrientReminderMuteByDay(
  raw: string | null | undefined,
): NutrientReminderMuteByDay {
  if (raw == null || raw === '') return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: NutrientReminderMuteByDay = {}
    for (const [day, ids] of Object.entries(parsed as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue
      if (!Array.isArray(ids)) continue
      const nutrientIds = ids.filter((id): id is string => typeof id === 'string' && id.length > 0)
      if (nutrientIds.length > 0) out[day] = [...new Set(nutrientIds)]
    }
    return out
  } catch {
    return {}
  }
}

export function loadNutrientReminderMuteByDay(
  storage: Pick<Storage, 'getItem'> = globalThis.localStorage,
): NutrientReminderMuteByDay {
  try {
    return parseNutrientReminderMuteByDay(storage.getItem(NUTRIENT_REMINDER_MUTE_STORAGE_KEY))
  } catch {
    return {}
  }
}

export function saveNutrientReminderMuteByDay(
  map: NutrientReminderMuteByDay,
  storage: Pick<Storage, 'setItem'> = globalThis.localStorage,
): void {
  try {
    storage.setItem(NUTRIENT_REMINDER_MUTE_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Ignore quota / private-mode failures; in-session mute still applies until reload.
  }
}

export function isNutrientReminderMutedOnDay(
  map: NutrientReminderMuteByDay,
  nutrientId: string,
  day: string,
): boolean {
  const ids = map[day]
  return ids != null && ids.includes(nutrientId)
}

/** Immutable toggle; returns a new map. */
export function setNutrientReminderMutedOnDay(
  map: NutrientReminderMuteByDay,
  nutrientId: string,
  day: string,
  muted: boolean,
): NutrientReminderMuteByDay {
  const existing = map[day] ?? []
  const has = existing.includes(nutrientId)
  if (muted && has) return map
  if (!muted && !has) return map

  const next: NutrientReminderMuteByDay = { ...map }
  if (muted) {
    next[day] = [...existing, nutrientId]
  } else {
    const filtered = existing.filter((id) => id !== nutrientId)
    if (filtered.length === 0) delete next[day]
    else next[day] = filtered
  }
  return next
}

/** Drop mute entries for days strictly before `keepFromDay` (ISO). */
export function pruneNutrientReminderMutesBefore(
  map: NutrientReminderMuteByDay,
  keepFromDay: string,
): NutrientReminderMuteByDay {
  const next: NutrientReminderMuteByDay = {}
  for (const [day, ids] of Object.entries(map)) {
    if (day >= keepFromDay && ids.length > 0) next[day] = ids
  }
  return next
}
