import { ForgeLogin, FORGE_PAGE } from '@rn/ui'
import { useAuth } from '@rn/auth'
import * as Linking from 'expo-linking'
import { SafeAreaView } from 'react-native-safe-area-context'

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
