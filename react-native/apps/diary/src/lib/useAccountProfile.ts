import { useAuth } from '@rn/auth'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { loadAccountProfile } from './profile'

/** The signed-in person's name and photo, reread each time the screen is shown. */
export function useAccountProfile() {
  const { session } = useAuth()
  const [profile, setProfile] = useState<{ name: string; path: string | null }>({ name: '', path: null })

  useFocusEffect(
    useCallback(() => {
      const userId = session?.user.id
      if (!userId) return
      void loadAccountProfile(userId).then((result) => {
        if ('error' in result) setProfile({ name: '', path: null })
        else setProfile({ name: result.displayName?.trim() ?? '', path: result.avatarPath })
      })
    }, [session?.user.id]),
  )

  return profile
}
