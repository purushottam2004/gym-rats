import { useAuth } from '@rn/auth'
import { Image } from 'expo-image'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
// The account is the same in every app, so the read is Assets'.
import { avatarUrl, loadAccountProfile } from '../../../assets/src/lib/profile'
import { useTheme } from '../theme/ThemeProvider'

const SIZE = 40

/** The signed-in person's photo, or their first letter, opening Profile. */
export function ProfileButton({ onPress }: { onPress: () => void }) {
  const { session } = useAuth()
  const { colors } = useTheme()
  const [profile, setProfile] = useState<{ name: string; path: string | null }>({ name: '', path: null })

  useFocusEffect(
    useCallback(() => {
      const userId = session?.user.id
      if (!userId) return
      void loadAccountProfile(userId).then((result) => {
        if ('error' in result) return
        setProfile({ name: result.displayName?.trim() ?? '', path: result.avatarPath })
      })
    }, [session?.user.id]),
  )

  const uri = avatarUrl(profile.path)
  const initial = (profile.name || session?.user.email || '?').charAt(0).toUpperCase()
  const circle = [styles.circle, { backgroundColor: colors.line }]

  return (
    <Pressable accessibilityLabel="Open profile" accessibilityRole="button" hitSlop={8} onPress={onPress}>
      {uri ? (
        <Image contentFit="cover" source={{ uri }} style={circle} />
      ) : (
        <View style={circle}>
          <Text style={[styles.initial, { color: colors.ink }]}>{initial}</Text>
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontSize: 16, fontWeight: '700' },
})
