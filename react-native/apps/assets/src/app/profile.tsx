import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Text, View } from 'react-native'
import { useAuth } from '@rn/auth'
import { ProfileAccount, ProfileName } from '@rn/ui'
import { ProfileAvatar } from '../components/ProfileAvatar'
import { loadAccountProfile } from '../lib/profile'
import { useTheme } from '../theme/ThemeProvider'
import { Screen, useChrome } from '../ui/chrome'

export default function ProfileScreen() {
  const router = useRouter()
  const { styles } = useChrome()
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
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={{ alignItems: 'center', gap: 12 }}>
        <ProfileAvatar name={name ?? ''} path={path} size={84} />
        <ProfileName scheme={resolved}>{name?.trim() || 'Profile'}</ProfileName>
      </View>
      <ProfileAccount
        app="assets"
        onDeleteAccount={() => router.push('/delete-account')}
        email={session?.user.email}
        onPreference={setPreference}
        onSignOut={() => void signOut()}
        preference={preference}
        scheme={resolved}
      />
    </Screen>
  )
}
