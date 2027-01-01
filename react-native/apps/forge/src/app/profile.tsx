import { useAuth } from '@rn/auth'
import { ProfileAccount } from '@rn/ui'
import { useRouter } from 'expo-router'
import { ScrollView, StyleSheet } from 'react-native'
import { useTheme } from '../theme/ThemeProvider'

export default function ProfileScreen() {
  const router = useRouter()
  const { session, signOut } = useAuth()
  const { colors, resolved, preference, setPreference } = useTheme()

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { backgroundColor: colors.page }]}
      style={{ flex: 1, backgroundColor: colors.page }}
    >
      <ProfileAccount
        app="forge"
        onDeleteAccount={() => router.push('/delete-account')}
        email={session?.user.email}
        onPreference={setPreference}
        onSignOut={() => void signOut()}
        preference={preference}
        scheme={resolved}
      />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 40,
  },
})