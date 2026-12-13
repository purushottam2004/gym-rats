import { ForgeLogin, FORGE_PAGE } from '@rn/ui'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '@rn/auth'

export default function LoginScreen() {
  const { signIn } = useAuth()

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: FORGE_PAGE }}>
      <ForgeLogin onSignIn={signIn} />
    </SafeAreaView>
  )
}
