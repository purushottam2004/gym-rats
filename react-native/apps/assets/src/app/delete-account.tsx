import { useRouter } from 'expo-router'
import { DeleteAccount } from '@rn/ui'
import { useAuth } from '@rn/auth'
import { useTheme } from '../theme/ThemeProvider'

export default function DeleteAccountScreen() {
  const router = useRouter()
  const { session, signIn, deleteAccount } = useAuth()
  const { resolved } = useTheme()

  return (
    <DeleteAccount
      app="assets"
      email={session?.user.email}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      onDelete={deleteAccount}
      onSignIn={signIn}
      scheme={resolved}
    />
  )
}
