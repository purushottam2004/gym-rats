import { ForgeSetPassword, FORGE_PAGE } from '@rn/ui'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAuth } from '../auth/AuthProvider'

export default function ResetPasswordScreen() {
  const { updatePassword } = useAuth()

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: FORGE_PAGE }}>
      <ForgeSetPassword onSetPassword={updatePassword} />
    </SafeAreaView>
  )
}
