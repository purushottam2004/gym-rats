import 'expo-sqlite/localStorage/install'
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { AppState, Platform } from 'react-native'
import { parseStoredSession } from './storedSession'

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost'])

/**
 * The Android emulator reaches this computer as 10.0.2.2.
 * Kept local to @rn/auth so it does not depend on @rn/api (avoids a cycle:
 * api → auth → api).
 */
function rewriteLocalHostForPlatform(url: string, os: string): string {
  const trimmed = url.replace(/\/$/, '')
  if (os !== 'android') return trimmed

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return trimmed
  }

  if (LOOPBACK_HOSTS.has(parsed.hostname)) {
    parsed.hostname = '10.0.2.2'
  }

  const path = parsed.pathname === '/' ? '' : parsed.pathname
  return `${parsed.protocol}//${parsed.host}${path}${parsed.search}`
}

let cachedClient: SupabaseClient | null = null
let refreshBound = false

/**
 * Lazily creates (and memoizes) a Supabase client from EXPO_PUBLIC_ env vars.
 * Reading env lazily means the module can be imported without credentials;
 * an error is only thrown when auth is actually attempted.
 */
export function getSupabaseClient(): SupabaseClient {
  if (cachedClient) return cachedClient

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !key) {
    throw new Error(
      'Missing Supabase env vars. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in the app .env (apps/echo/.env, apps/threads/.env, or apps/assets/.env).',
    )
  }

  cachedClient = createClient(rewriteLocalHostForPlatform(url, Platform.OS), key, {
    auth: {
      storage: localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  })

  if (!refreshBound) {
    refreshBound = true
    AppState.addEventListener('change', (state) => {
      if (!cachedClient) return
      if (state === 'active') {
        void cachedClient.auth.startAutoRefresh()
      } else {
        void cachedClient.auth.stopAutoRefresh()
      }
    })
  }

  return cachedClient
}

/** The signed-in session saved on this device, without any network call. */
export function storedSession(): Session | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL
  if (!url) return null
  try {
    const project = new URL(url).hostname.split('.')[0]
    return parseStoredSession<Session>(localStorage.getItem(`sb-${project}-auth-token`))
  } catch {
    return null
  }
}
