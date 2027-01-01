import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Linking, Platform } from 'react-native'
import { consumeAuthRedirectUrl } from './authRedirect'
import { getSupabaseClient, storedSession } from './supabase'

export type AuthContextValue = {
  ready: boolean
  session: Session | null
  /** True after a password-recovery email link establishes a session. */
  passwordRecovery: boolean
  configError: string | null
  signIn: (email: string, password: string) => Promise<string | null>
  /** Sends Supabase's reset email. `redirectTo` must be allowlisted in Auth settings. */
  requestPasswordReset: (email: string, redirectTo: string) => Promise<string | null>
  /** Sets a new password while a recovery (or normal) session is active. */
  updatePassword: (password: string) => Promise<string | null>
  signOut: () => Promise<void>
  /** Deletes the account and its data in every app, then signs this device out. */
  deleteAccount: (password: string) => Promise<string | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readConfigError(): string | null {
  try {
    getSupabaseClient()
    return null
  } catch (err) {
    return err instanceof Error ? err.message : 'Auth is not configured'
  }
}

/** The function's own message, which supabase-js keeps inside the failed response. */
async function functionErrorMessage(error: { message: string; context?: unknown }): Promise<string> {
  const body = await (error.context as Response | undefined)?.json?.().catch(() => null)
  return typeof body?.error === 'string' ? body.error : error.message
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [configError] = useState(readConfigError)
  // Open straight away from the saved session: a refresh without internet can
  // take a long time and then report no session.
  const [saved] = useState(() => (configError === null ? storedSession() : null))
  const [ready, setReady] = useState(configError !== null || saved !== null)
  const [session, setSession] = useState<Session | null>(saved)
  const [passwordRecovery, setPasswordRecovery] = useState(false)

  useEffect(() => {
    if (configError) return

    const supabase = getSupabaseClient()
    let active = true

    async function applyRedirect(url: string | null) {
      if (!url || !active) return
      const result = await consumeAuthRedirectUrl(supabase, url)
      if (!active) return
      if (result.recovery) setPasswordRecovery(true)
      if (Platform.OS === 'web' && result.handled && typeof window !== 'undefined') {
        const clean = `${window.location.origin}${window.location.pathname}`
        window.history.replaceState({}, '', clean)
      }
    }

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return
        setSession(data.session ?? storedSession())
        setReady(true)
      })
      .catch(() => {
        if (!active) return
        setSession(storedSession())
        setReady(true)
      })

    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') setPasswordRecovery(false)
      setSession(next ?? (event === 'SIGNED_OUT' ? null : storedSession()))
      setReady(true)
    })

    void Linking.getInitialURL().then((url) => void applyRedirect(url ?? null))
    const linking = Linking.addEventListener('url', ({ url }) => {
      void applyRedirect(url)
    })

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      void applyRedirect(window.location.href)
    }

    return () => {
      active = false
      data.subscription.unsubscribe()
      linking.remove()
    }
  }, [configError])

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      session,
      passwordRecovery,
      configError,
      async signIn(email, password) {
        const { error } = await getSupabaseClient().auth.signInWithPassword({
          email,
          password,
        })
        return error?.message ?? null
      },
      async requestPasswordReset(email, redirectTo) {
        const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email, {
          redirectTo,
        })
        return error?.message ?? null
      },
      async updatePassword(password) {
        const { error } = await getSupabaseClient().auth.updateUser({ password })
        if (!error) setPasswordRecovery(false)
        return error?.message ?? null
      },
      async signOut() {
        setPasswordRecovery(false)
        await getSupabaseClient().auth.signOut()
      },
      async deleteAccount(password) {
        const supabase = getSupabaseClient()
        const { error } = await supabase.functions.invoke('delete_account', { body: { password } })
        if (error) return functionErrorMessage(error)
        setPasswordRecovery(false)
        await supabase.auth.signOut({ scope: 'local' })
        // Nothing saved on this device may outlive the account.
        localStorage.clear()
        return null
      },
    }),
    [ready, session, passwordRecovery, configError],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return value
}
