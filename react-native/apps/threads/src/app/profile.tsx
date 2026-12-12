import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Text, View } from 'react-native'
import { useAuth } from '@rn/auth'
import { RoleAvatar } from '../components/RoleAvatar'
import { loadAccountProfile } from '../lib/db'
import { Banner, Screen, SecondaryButton, styles } from '../ui/chrome'

export default function ProfileScreen() {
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
        <Text style={styles.title}>{name?.trim() || 'Profile'}</Text>
        {session?.user.email ? <Text style={styles.muted}>{session.user.email}</Text> : null}
      </View>
      <SecondaryButton label="Sign out" onPress={() => void signOut()} />
    </Screen>
  )
}
