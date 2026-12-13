/** Per-lift kg stepper size (device preference — no cross-module runtime imports). */

export type LiftLoadStep = 2.5 | 5

export const DEFAULT_LIFT_LOAD_STEP: LiftLoadStep = 2.5

export const LIFT_LOAD_STEPS_STORAGE_KEY = 'gym-rats-lift-load-steps'

export function isLiftLoadStep(value: unknown): value is LiftLoadStep {
  return value === 2.5 || value === 5
}

/** Map of lift id → step kg. Missing keys mean default 2.5. */
export type LiftLoadSteps = Record<string, LiftLoadStep>

export function parseLiftLoadSteps(raw: string | null | undefined): LiftLoadSteps {
  if (raw == null || raw === '') return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const out: LiftLoadSteps = {}
    for (const [liftId, step] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof liftId === 'string' && liftId.length > 0 && isLiftLoadStep(step)) {
        out[liftId] = step
      }
    }
    return out
  } catch {
    return {}
  }
}

export function loadLiftLoadSteps(
  storage: Pick<Storage, 'getItem'> = globalThis.localStorage,
): LiftLoadSteps {
  try {
    return parseLiftLoadSteps(storage.getItem(LIFT_LOAD_STEPS_STORAGE_KEY))
  } catch {
    return {}
  }
}

export function saveLiftLoadSteps(
  steps: LiftLoadSteps,
  storage: Pick<Storage, 'setItem'> = globalThis.localStorage,
): void {
  try {
    storage.setItem(LIFT_LOAD_STEPS_STORAGE_KEY, JSON.stringify(steps))
  } catch {
    // Ignore quota / private-mode failures; in-session callers keep their own copy.
  }
}

export function liftLoadStepFor(
  steps: LiftLoadSteps,
  liftId: string,
): LiftLoadStep {
  return steps[liftId] ?? DEFAULT_LIFT_LOAD_STEP
}

export function withLiftLoadStep(
  steps: LiftLoadSteps,
  liftId: string,
  step: LiftLoadStep,
): LiftLoadSteps {
  return { ...steps, [liftId]: step }
}

/** Avoid float drift when stepping by 2.5 / 5. */
export function stepLoadKg(value: number, delta: number): number {
  const next = Math.round((value + delta) * 10) / 10
  return next < 0 ? 0 : next
}

/** Display kg without noisy trailing zeros (7.5 stays, 10 stays). */
export function formatLoadKg(value: number): string {
  if (!Number.isFinite(value)) return '0'
  const rounded = Math.round(value * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}
