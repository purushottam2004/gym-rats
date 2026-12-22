import { ScrollView } from 'react-native'
import { useAuth } from '@rn/auth'
import { ProfileAccount } from '@rn/ui'
import { useTheme } from '../theme/ThemeProvider'

export default function ProfileScreen() {
  const { colors, resolved, preference, setPreference } = useTheme()
  const { session, signOut } = useAuth()

  return (
    <ScrollView style={{ backgroundColor: colors.page }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <ProfileAccount
        email={session?.user.email}
        onPreference={setPreference}
        onSignOut={() => void signOut()}
        preference={preference}
        scheme={resolved}
      />
    </ScrollView>
  )
}
