import { Pressable, StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@rn/auth'

export default function HomeScreen() {
  const { signOut } = useAuth()

  return (
    <SafeAreaView style={styles.page}>
      <Pressable accessibilityRole="button" onPress={() => void signOut()} style={styles.signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#f7f4ef',
  },
  signOut: {
    marginTop: 'auto',
    marginHorizontal: 24,
    marginBottom: 24,
    alignItems: 'center',
    paddingVertical: 12,
  },
  signOutText: {
    color: '#6b645c',
    fontSize: 16,
    fontWeight: '600',
  },
})
