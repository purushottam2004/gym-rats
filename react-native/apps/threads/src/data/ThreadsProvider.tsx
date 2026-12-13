import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { useAuth } from '@rn/auth'
import { loadWorkspace } from '../lib/db'
import type { Role, Thread } from '../lib/model'
import {
  endPrimaryRoleLiveActivity,
  syncPrimaryRoleLiveActivity,
} from '../lib/primaryRoleLiveActivity'
import { syncThreadReminderNotifications } from '../lib/threadReminderNotifications'

type ThreadsContextValue = {
  ready: boolean
  error: string | null
  roles: Role[]
  threads: Thread[]
  refresh: () => Promise<void>
}

const ThreadsContext = createContext<ThreadsContextValue | null>(null)

export function ThreadsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user?.id ?? null
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [roles, setRoles] = useState<Role[]>([])
  const [threads, setThreads] = useState<Thread[]>([])

  const refresh = useCallback(async () => {
    if (!userId) return
    const result = await loadWorkspace()
    if ('error' in result) {
      setError(result.error)
    } else {
      setError(null)
      setRoles(result.roles)
      setThreads(result.threads)
      void syncThreadReminderNotifications({ threads: result.threads })
      void syncPrimaryRoleLiveActivity(result.roles)
    }
    setLoadedFor(userId)
  }, [userId])

  useEffect(() => {
    if (!userId) {
      void endPrimaryRoleLiveActivity()
      return
    }
    let cancelled = false
    void loadWorkspace().then((result) => {
      if (cancelled) return
      if ('error' in result) {
        setError(result.error)
      } else {
        setError(null)
        setRoles(result.roles)
        setThreads(result.threads)
        void syncThreadReminderNotifications({ threads: result.threads })
        void syncPrimaryRoleLiveActivity(result.roles)
      }
      setLoadedFor(userId)
    })
    return () => {
      cancelled = true
    }
  }, [userId])

  // iOS ends Live Activities after hours and users can swipe them away.
  useEffect(() => {
    if (!userId || loadedFor !== userId) return
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncPrimaryRoleLiveActivity(roles)
    })
    return () => subscription.remove()
  }, [userId, loadedFor, roles])

  const value = useMemo<ThreadsContextValue>(() => {
    if (!userId) {
      return { ready: true, error: null, roles: [], threads: [], refresh }
    }
    if (loadedFor !== userId) {
      return { ready: false, error: null, roles: [], threads: [], refresh }
    }
    return { ready: true, error, roles, threads, refresh }
  }, [userId, loadedFor, error, roles, threads, refresh])

  return <ThreadsContext.Provider value={value}>{children}</ThreadsContext.Provider>
}

export function useThreads(): ThreadsContextValue {
  const value = useContext(ThreadsContext)
  if (!value) throw new Error('useThreads must be used inside ThreadsProvider')
  return value
}
