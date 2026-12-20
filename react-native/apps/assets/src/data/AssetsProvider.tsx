import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '@rn/auth'
import { ensureUnits, loadAccounts, loadKinds, loadRates, loadUnits } from '../lib/db'
import type { Account, AssetUnit, CustomKind, UnitRate } from '../lib/model'

type AssetsContextValue = {
  ready: boolean
  error: string | null
  accounts: Account[]
  kinds: CustomKind[]
  units: AssetUnit[]
  rates: UnitRate[]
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
  const [units, setUnits] = useState<AssetUnit[]>([])
  const [rates, setRates] = useState<UnitRate[]>([])

  const loadRest = useCallback(async () => {
    const [accountsResult, kindsResult, unitsResult, ratesResult] = await Promise.all([
      loadAccounts(),
      loadKinds(),
      loadUnits(),
      loadRates(),
    ])
    if ('error' in accountsResult) return { error: accountsResult.error }
    if ('error' in kindsResult) return { error: kindsResult.error }
    if ('error' in unitsResult) return { error: unitsResult.error }
    if ('error' in ratesResult) return { error: ratesResult.error }
    return {
      accounts: accountsResult.accounts,
      kinds: kindsResult.kinds,
      units: unitsResult.units,
      rates: ratesResult.rates,
    }
  }, [])

  const loadAll = useCallback(async () => {
    const ensureError = await ensureUnits()
    if (ensureError) return { error: ensureError }
    return loadRest()
  }, [loadRest])

  const apply = useCallback((result: Awaited<ReturnType<typeof loadAll>>) => {
    if ('error' in result) {
      setError(result.error ?? 'Could not load assets')
      return
    }
    setError(null)
    setAccounts(result.accounts)
    setKinds(result.kinds)
    setUnits(result.units)
    setRates(result.rates)
  }, [])

  const refresh = useCallback(async () => {
    if (!userId) return
    apply(await loadAll())
    setLoadedFor(userId)
  }, [userId, apply, loadAll])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    void loadAll().then((result) => {
      if (cancelled) return
      apply(result)
      setLoadedFor(userId)
    })
    return () => {
      cancelled = true
    }
  }, [userId, apply, loadAll])

  const value = useMemo<AssetsContextValue>(() => {
    if (!userId) {
      return { ready: true, error: null, accounts: [], kinds: [], units: [], rates: [], refresh }
    }
    if (loadedFor !== userId) {
      return { ready: false, error: null, accounts: [], kinds: [], units: [], rates: [], refresh }
    }
    return { ready: true, error, accounts, kinds, units, rates, refresh }
  }, [userId, loadedFor, error, accounts, kinds, units, rates, refresh])

  return <AssetsContext.Provider value={value}>{children}</AssetsContext.Provider>
}

export function useAssets(): AssetsContextValue {
  const value = useContext(AssetsContext)
  if (!value) throw new Error('useAssets must be used inside AssetsProvider')
  return value
}
