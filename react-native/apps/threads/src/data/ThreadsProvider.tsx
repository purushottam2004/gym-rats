import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { useAuth } from '@rn/auth'
import { loadWorkspace } from '../lib/db'
import type { Role, Thread, ThreadStatus } from '../lib/model'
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
  /** Shows a status before the server has it. */
  patchStatus: (id: string, status: ThreadStatus) => void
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

  const patchStatus = useCallback((id: string, status: ThreadStatus) => {
    setThreads((list) => list.map((thread) => (thread.id === id ? { ...thread, status } : thread)))
  }, [])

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
      return { ready: true, error: null, roles: [], threads: [], refresh, patchStatus }
    }
    if (loadedFor !== userId) {
      return { ready: false, error: null, roles: [], threads: [], refresh, patchStatus }
    }
    return { ready: true, error, roles, threads, refresh, patchStatus }
  }, [userId, loadedFor, error, roles, threads, refresh, patchStatus])

  return <ThreadsContext.Provider value={value}>{children}</ThreadsContext.Provider>
}

export function useThreads(): ThreadsContextValue {
  const value = useContext(ThreadsContext)
  if (!value) throw new Error('useThreads must be used inside ThreadsProvider')
  return value
}
