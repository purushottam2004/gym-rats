import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { loadSetHistory, onPendingSetsChanged } from './gym'
import { liftHistory } from './offlineSets'

/** This person's sets for a Lift: saved ones at once, refreshed when online. */
export function useLiftHistory(liftId: string | null) {
  const { session } = useAuth()
  const userId = session?.user.id
  const [version, setVersion] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    const reread = () => setVersion((value) => value + 1)
    void loadSetHistory(userId)
      .then(reread)
      .catch(() => {})
      .finally(() => setLoading(false))
    return onPendingSetsChanged(reread)
  }, [userId])

  const sets = useMemo(
    () => (userId && liftId && version >= 0 ? liftHistory(localStorage, userId, liftId) : []),
    [userId, liftId, version],
  )
  return { sets, loading }
}
