/**
 * The session supabase-js keeps on the device. Used when it cannot be refreshed
 * without internet, so the app does not fall back to the login screen. The
 * client deletes it on sign-out or when the server rejects the token.
 */
export function parseStoredSession<T>(raw: string | null | undefined): T | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as { access_token?: unknown; refresh_token?: unknown; user?: { id?: unknown } }
    const complete =
      typeof value?.access_token === 'string' &&
      typeof value.refresh_token === 'string' &&
      typeof value.user?.id === 'string'
    return complete ? (value as T) : null
  } catch {
    return null
  }
}
