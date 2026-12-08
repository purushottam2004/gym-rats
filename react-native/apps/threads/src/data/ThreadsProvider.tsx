import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { loadWorkspace } from '../lib/db'
import type { Role, Thread } from '../lib/model'

type ThreadsContextValue = {
  ready: boolean
  error: string | null
  roles: Role[]
  threads: Thread[]
  refresh: () => Promise<void>
}

const ThreadsContext = createContext<ThreadsContextValue | null>(null)

export function ThreadsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [roles, setRoles] = useState<Role[]>([])
  const [threads, setThreads] = useState<Thread[]>([])

  const refresh = useCallback(async () => {
    const result = await loadWorkspace()
    if ('error' in result) {
      setError(result.error)
    } else {
      setError(null)
      setRoles(result.roles)
      setThreads(result.threads)
    }
    setReady(true)
  }, [])

  useEffect(() => {
    let cancelled = false
    void loadWorkspace().then((result) => {
      if (cancelled) return
      if ('error' in result) {
        setError(result.error)
      } else {
        setError(null)
        setRoles(result.roles)
        setThreads(result.threads)
      }
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const value = useMemo(
    () => ({ ready, error, roles, threads, refresh }),
    [ready, error, roles, threads, refresh],
  )

  return <ThreadsContext.Provider value={value}>{children}</ThreadsContext.Provider>
}

export function useThreads(): ThreadsContextValue {
  const value = useContext(ThreadsContext)
  if (!value) throw new Error('useThreads must be used inside ThreadsProvider')
  return value
}
