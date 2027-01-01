import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Avatar } from '../components/Avatar'
import { LoadingBlock } from '../components/BrandLoader'
import { Screen } from '../components/Screen'
import { loadBlockedUsers, unblockUser, type BlockedUser } from '../lib/safety'
import { useScreenStyles } from '../theme/ThemeProvider'

export default function BlockedUsersScreen() {
  const screen = useScreenStyles()
  const router = useRouter()
  const [people, setPeople] = useState<BlockedUser[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setPeople(await loadBlockedUsers())
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the list')
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  return (
    <Screen>
      <Text style={screen.title}>Blocked users</Text>
      {error ? <Text style={screen.error}>{error}</Text> : null}
      {people === null ? (
        error ? null : <LoadingBlock label="Loading" />
      ) : people.length === 0 ? (
        <Text style={screen.muted}>You have not blocked anyone.</Text>
      ) : (
        <View style={screen.card}>
          {people.map((person, index) => (
            <View key={person.user_id} style={[screen.row, index === 0 && screen.rowFirst]}>
              <View style={screen.memberRow}>
                <Avatar name={person.display_name} path={person.avatar_path} />
                <Text style={screen.rowTitle}>{person.display_name ?? 'Unnamed'}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  void unblockUser(person.user_id)
                    .then(load)
                    .catch((err: unknown) =>
                      setError(err instanceof Error ? err.message : 'Could not unblock'),
                    )
                }
              >
                <Text style={screen.addText}>Unblock</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={screen.secondaryButton}>
        <Text style={screen.secondaryButtonText}>Back</Text>
      </Pressable>
    </Screen>
  )
}
