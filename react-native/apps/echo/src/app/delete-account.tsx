import { useRouter } from 'expo-router'
import { Platform } from 'react-native'
import { DeleteAccount } from '@rn/ui'
import { useAuth } from '../auth/AuthProvider'
import { useTheme } from '../theme/ThemeProvider'

export default function DeleteAccountScreen() {
  const router = useRouter()
  const { session, signIn, deleteAccount } = useAuth()
  const { resolved } = useTheme()

  async function deleteAndSilence(password: string) {
    const failed = await deleteAccount(password)
    // Reminders live on the phone and would still name what was deleted.
    if (!failed && Platform.OS !== 'web') {
      const Notifications = await import('expo-notifications')
      await Notifications.cancelAllScheduledNotificationsAsync()
    }
    return failed
  }

  return (
    <DeleteAccount
      app="echo"
      email={session?.user.email}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onDelete={deleteAndSilence}
      onSignIn={signIn}
      scheme={resolved}
    />
  )
}
