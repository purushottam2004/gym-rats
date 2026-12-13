import { ForgeSetPassword, FORGE_PAGE } from '@rn/ui'
import { useAuth } from '@rn/auth'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function ResetPasswordScreen() {
  const { updatePassword } = useAuth()

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: FORGE_PAGE }}>
      <ForgeSetPassword onSetPassword={updatePassword} />
    </SafeAreaView>
  )
}
