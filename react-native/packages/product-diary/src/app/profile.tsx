import { useRouter } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useAuth } from '@rn/auth'
import { ProfileAccount, ProfileName } from '@rn/ui'
import { ProfileAvatar } from '../components/ProfileAvatar'
import { useAccountProfile } from '../lib/useAccountProfile'
import { useDiaryRoutes } from '../navigation/diaryRoutes'
import { useTheme } from '../theme/ThemeProvider'

export default function ProfileScreen() {
  const router = useRouter()
  const { base } = useDiaryRoutes()
  const { colors, resolved, preference, setPreference } = useTheme()
  const { session, signOut } = useAuth()
  const { name, path } = useAccountProfile()

  return (
    <ScrollView style={{ backgroundColor: colors.page }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <View style={{ alignItems: 'center', gap: 12 }}>
        <ProfileAvatar name={name} path={path} size={84} />
        <ProfileName scheme={resolved}>{name || 'Profile'}</ProfileName>
      </View>
      <ProfileAccount
        app={base ? 'forge' : 'diary'}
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
