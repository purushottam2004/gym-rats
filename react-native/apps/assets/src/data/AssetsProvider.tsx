import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '@rn/auth'
import { loadAccounts } from '../lib/db'
import type { Account } from '../lib/model'

type AssetsContextValue = {
  ready: boolean
  error: string | null
  accounts: Account[]
  refresh: () => Promise<void>
}

const AssetsContext = createContext<AssetsContextValue | null>(null)

export function AssetsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user?.id ?? null
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])

  const refresh = useCallback(async () => {
    if (!userId) return
    const result = await loadAccounts()
    if ('error' in result) {
      setError(result.error)
    } else {
      setError(null)
      setAccounts(result.accounts)
    }
    setLoadedFor(userId)
  }, [userId])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void loadAccounts().then((result) => {
      if (cancelled) return
      if ('error' in result) {
        setError(result.error)
      } else {
        setError(null)
        setAccounts(result.accounts)
      }
      setLoadedFor(userId)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  const value = useMemo<AssetsContextValue>(() => {
    if (!userId) {
      return { ready: true, error: null, accounts: [], refresh }
    }
    if (loadedFor !== userId) {
      return { ready: false, error: null, accounts: [], refresh }
    }
    return { ready: true, error, accounts, refresh }
  }, [userId, loadedFor, error, accounts, refresh])

  return <AssetsContext.Provider value={value}>{children}</AssetsContext.Provider>
}

export function useAssets(): AssetsContextValue {
  const value = useContext(AssetsContext)
  if (!value) throw new Error('useAssets must be used inside AssetsProvider')
  return value
}
