export const LIVE_ACTIVITY_STORAGE_KEY = 'threads-role-live-activity'

/** On unless the user turned it off. */
export function parseLiveActivityEnabled(raw: string | null | undefined): boolean {
  return raw !== 'off'
}

export function loadLiveActivityEnabled(): boolean {
  try {
    return parseLiveActivityEnabled(localStorage.getItem(LIVE_ACTIVITY_STORAGE_KEY))
  } catch {
    return true
  }
}

export function saveLiveActivityEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(LIVE_ACTIVITY_STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
    // Setting still applies for this session if storage is unavailable.
  }
}
