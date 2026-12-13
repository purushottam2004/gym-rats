import { ForgeLogin, FORGE_PAGE } from '@rn/ui'
import * as Linking from 'expo-linking'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '../auth/AuthProvider'

export default function LoginScreen() {
  const { signIn, requestPasswordReset } = useAuth()

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: FORGE_PAGE }}>
      <ForgeLogin
        onRequestPasswordReset={(email) =>
          requestPasswordReset(email, Linking.createURL('reset-password'))
        }
        onSignIn={signIn}
      />
    </SafeAreaView>
  )
}
