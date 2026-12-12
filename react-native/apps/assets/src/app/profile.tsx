import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useAuth } from '@rn/auth'
import { ProfileAvatar } from '../components/ProfileAvatar'
import { loadAccountProfile } from '../lib/profile'
import type { AppearancePreference } from '../theme/appearancePreference'
import { useTheme } from '../theme/ThemeProvider'
import { Screen, SecondaryButton, useChrome } from '../ui/chrome'

const APPEARANCE_OPTIONS: { value: AppearancePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export default function ProfileScreen() {
  const { colors, styles } = useChrome()
  const { preference, setPreference } = useTheme()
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
        <Text style={styles.title}>{name?.trim() || 'Profile'}</Text>
        {session?.user.email ? <Text style={styles.muted}>{session.user.email}</Text> : null}
      </View>
      <Text style={styles.label}>Appearance</Text>
      <View style={{ gap: 8 }}>
        {APPEARANCE_OPTIONS.map((option) => {
          const selected = preference === option.value
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              key={option.value}
              onPress={() => setPreference(option.value)}
              style={[
                styles.card,
                { flexDirection: 'row', justifyContent: 'space-between' },
                selected && { backgroundColor: colors.selected, borderColor: colors.ink },
              ]}
            >
              <Text style={{ color: colors.ink, fontWeight: '600' }}>{option.label}</Text>
              {selected ? <Text style={{ color: colors.ink, fontWeight: '600' }}>Selected</Text> : null}
            </Pressable>
          )
        })}
      </View>
      <SecondaryButton label="Sign out" onPress={() => void signOut()} />
    </Screen>
  )
}
