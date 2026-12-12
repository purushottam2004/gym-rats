import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, StyleSheet } from 'react-native'
import { useAuth } from '@rn/auth'
import { loadAccountProfile } from '../lib/db'
import { RoleAvatar } from './RoleAvatar'

/** Same trailing control as Echo: a 28px circle that opens Profile. */
export function ProfileAvatarButton() {
  const router = useRouter()
  const { session } = useAuth()
  const [name, setName] = useState<string | null>(null)
  const [path, setPath] = useState<string | null>(null)

  useFocusEffect(
    useCallback(() => {
      const userId = session?.user.id
      if (!userId) return
      void loadAccountProfile(userId).then((result) => {
        if ('error' in result) {
          setName(null)
          setPath(null)
          return
        }
        setName(result.displayName)
        setPath(result.avatarPath)
      })
    }, [session?.user.id]),
  )

  return (
    <Pressable
      accessibilityLabel="Open profile"
      accessibilityRole="button"
      hitSlop={6}
      onPress={() => router.push('/profile')}
      style={styles.hit}
    >
      <RoleAvatar bucket="avatars" name={name ?? ''} path={path} size={28} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  hit: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
