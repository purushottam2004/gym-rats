import type { SupabaseClient } from '@supabase/supabase-js'

/** Pull auth callback params from a query string and/or hash fragment. */
export function authParamsFromUrl(url: string): {
  code?: string
  token_hash?: string
  type?: string
  access_token?: string
  refresh_token?: string
} {
  const hashIndex = url.indexOf('#')
  const queryIndex = url.indexOf('?')
  const params = new URLSearchParams()

  if (queryIndex >= 0) {
    const end = hashIndex >= 0 && hashIndex > queryIndex ? hashIndex : undefined
    new URLSearchParams(url.slice(queryIndex + 1, end)).forEach((value, key) => {
      params.set(key, value)
    })
  }
  if (hashIndex >= 0) {
    new URLSearchParams(url.slice(hashIndex + 1)).forEach((value, key) => {
      params.set(key, value)
    })
  }

  return {
    code: params.get('code') ?? undefined,
    token_hash: params.get('token_hash') ?? undefined,
    type: params.get('type') ?? undefined,
    access_token: params.get('access_token') ?? undefined,
    refresh_token: params.get('refresh_token') ?? undefined,
  }
}

export type ConsumeAuthRedirectResult = {
  /** True when a recovery session was established from this URL. */
  recovery: boolean
  /** True when the URL looked like an auth callback and was handled. */
  handled: boolean
  error: string | null
}

/**
 * Turn a Supabase auth redirect (email recovery, etc.) into a session.
 * Supports PKCE `code`, email `token_hash`, and implicit `access_token`/`refresh_token`.
 */
export async function consumeAuthRedirectUrl(
  supabase: SupabaseClient,
  url: string,
): Promise<ConsumeAuthRedirectResult> {
  const params = authParamsFromUrl(url)
  const looksLikeAuth =
    Boolean(params.code) ||
    Boolean(params.token_hash) ||
    Boolean(params.access_token && params.refresh_token)

  if (!looksLikeAuth) {
    return { recovery: false, handled: false, error: null }
  }

  if (params.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(params.code)
    if (error) return { recovery: false, handled: true, error: error.message }
    return {
      recovery: params.type === 'recovery',
      handled: true,
      error: null,
    }
  }

  if (params.token_hash && params.type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: params.token_hash,
      type: params.type as 'recovery' | 'email' | 'signup' | 'invite' | 'magiclink' | 'email_change',
    })
    if (error) return { recovery: false, handled: true, error: error.message }
    return {
      recovery: params.type === 'recovery',
      handled: true,
      error: null,
    }
  }

  if (params.access_token && params.refresh_token) {
    const { error } = await supabase.auth.setSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
    })
    if (error) return { recovery: false, handled: true, error: error.message }
    return {
      recovery: params.type === 'recovery',
      handled: true,
      error: null,
    }
  }

  return { recovery: false, handled: false, error: null }
}
