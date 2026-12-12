import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { View } from 'react-native'
import { useAuth } from '@rn/auth'
import { ProfileAccount, ProfileName } from '@rn/ui'
import { RoleAvatar } from '../components/RoleAvatar'
import { loadAccountProfile } from '../lib/db'
import { useTheme } from '../theme/ThemeProvider'
import { Banner, Screen } from '../ui/chrome'

export default function ProfileScreen() {
  const { resolved, preference, setPreference } = useTheme()
  const { session, signOut } = useAuth()
  const [name, setName] = useState<string | null>(null)
  const [path, setPath] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useFocusEffect(
    useCallback(() => {
      const userId = session?.user.id
      if (!userId) return
      void loadAccountProfile(userId).then((result) => {
        if ('error' in result) {
          setError(result.error)
          return
        }
        setError(null)
        setName(result.displayName)
        setPath(result.avatarPath)
      })
    }, [session?.user.id]),
  )

  return (
    <Screen>
      <Banner text={error} />
      <View style={{ alignItems: 'center', gap: 12 }}>
        <RoleAvatar bucket="avatars" name={name ?? ''} path={path} size={84} />
        <ProfileName scheme={resolved}>{name?.trim() || 'Profile'}</ProfileName>
      </View>
      <ProfileAccount
        email={session?.user.email}
        onPreference={setPreference}
        onSignOut={() => void signOut()}
        preference={preference}
        scheme={resolved}
      />
    </Screen>
  )
}
