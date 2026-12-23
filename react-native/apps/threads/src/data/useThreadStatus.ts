import { useCallback, useState } from 'react'
import { setThreadStatus } from '../lib/db'
import type { ThreadStatus } from '../lib/model'
import { useThreads } from './ThreadsProvider'

/** Change a thread's status from a swipe, then reload. */
export function useThreadStatus() {
  const { refresh } = useThreads()
  const [statusError, setStatusError] = useState<string | null>(null)
  const setStatus = useCallback(
    async (id: string, status: ThreadStatus) => {
      setStatusError(await setThreadStatus(id, status))
      await refresh()
    },
    [refresh],
  )
  return { statusError, setStatus }
}
