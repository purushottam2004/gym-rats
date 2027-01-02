import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import { syncPendingSets } from './gym'

export function useSyncPendingSets(userId: string | undefined) {
  // Send sets logged without internet as soon as there is a connection again.
  useEffect(() => {
    if (!userId) return
    const sync = () => void syncPendingSets()
    sync()
    const timer = setInterval(sync, 15_000)
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync()
    })
    const web = Platform.OS === 'web' && typeof window !== 'undefined' ? window : null
    web?.addEventListener('online', sync)
    return () => {
      clearInterval(timer)
      app.remove()
      web?.removeEventListener('online', sync)
    }
  }, [userId])
}
