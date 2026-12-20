import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '@rn/auth'
import { loadAccounts, loadKinds } from '../lib/db'
import type { Account, CustomKind } from '../lib/model'

type AssetsContextValue = {
  ready: boolean
  error: string | null
  accounts: Account[]
  kinds: CustomKind[]
  refresh: () => Promise<void>
}

const AssetsContext = createContext<AssetsContextValue | null>(null)

export function AssetsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user?.id ?? null
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [kinds, setKinds] = useState<CustomKind[]>([])

  const applyLoad = useCallback(
    (
      accountsResult: Awaited<ReturnType<typeof loadAccounts>>,
      kindsResult: Awaited<ReturnType<typeof loadKinds>>,
    ) => {
      if ('error' in accountsResult) {
        setError(accountsResult.error)
      } else if ('error' in kindsResult) {
        setError(kindsResult.error)
        setAccounts(accountsResult.accounts)
      } else {
        setError(null)
        setAccounts(accountsResult.accounts)
        setKinds(kindsResult.kinds)
      }
    },
    [],
  )

  const refresh = useCallback(async () => {
    if (!userId) return
    const [accountsResult, kindsResult] = await Promise.all([loadAccounts(), loadKinds()])
    applyLoad(accountsResult, kindsResult)
    setLoadedFor(userId)
  }, [userId, applyLoad])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void Promise.all([loadAccounts(), loadKinds()]).then(([accountsResult, kindsResult]) => {
      if (cancelled) return
      applyLoad(accountsResult, kindsResult)
      setLoadedFor(userId)
    })
    return () => {
      cancelled = true
    }
  }, [userId, applyLoad])

  const value = useMemo<AssetsContextValue>(() => {
    if (!userId) {
      return { ready: true, error: null, accounts: [], kinds: [], refresh }
    }
    if (loadedFor !== userId) {
      return { ready: false, error: null, accounts: [], kinds: [], refresh }
    }
    return { ready: true, error, accounts, kinds, refresh }
  }, [userId, loadedFor, error, accounts, kinds, refresh])

  return <AssetsContext.Provider value={value}>{children}</AssetsContext.Provider>
}

export function useAssets(): AssetsContextValue {
  const value = useContext(AssetsContext)
  if (!value) throw new Error('useAssets must be used inside AssetsProvider')
  return value
}
