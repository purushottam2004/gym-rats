import { showToast } from '@rn/ui'
import { useCallback, useState } from 'react'
import { setThreadStatus } from '../lib/db'
import { doneHaptic } from '../lib/haptics'
import type { ThreadStatus } from '../lib/model'
import { useThreads } from './ThreadsProvider'

/**
 * Change a thread's status. The list moves at once; the server follows, and a
 * refused change is put back. Marking done can be undone from the toast.
 */
export function useThreadStatus() {
  const { threads, patchStatus, refresh } = useThreads()
  const [statusError, setStatusError] = useState<string | null>(null)

  const setStatus = useCallback(
    async (id: string, status: ThreadStatus) => {
      const before = threads.find((thread) => thread.id === id)?.status
      if (before === status) return

      /** Returns false, with the old status shown again, when the server refused. */
      async function write(next: ThreadStatus, previous: ThreadStatus | undefined) {
        patchStatus(id, next)
        const message = await setThreadStatus(id, next)
        setStatusError(message)
        if (message && previous) patchStatus(id, previous)
        return !message
      }

      if (status === 'done') doneHaptic()
      const saved = write(status, before)
      if (status === 'done' && before) {
        showToast({
          message: 'Marked done',
          actionLabel: 'Undo',
          // Waits for the first write, so the two cannot land in the wrong order.
          onAction: () =>
            void saved.then(async (ok) => {
              if (!ok) return
              await write(before, status)
              await refresh()
            }),
        })
      }
      await saved
      await refresh()
    },
    [threads, patchStatus, refresh],
  )

  return { statusError, setStatus }
}
