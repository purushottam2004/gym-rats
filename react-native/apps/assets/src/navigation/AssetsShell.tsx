import { Stack } from 'expo-router'
import { View } from 'react-native'
import { ConfirmHost, ToastHost } from '@rn/ui'
import { AssetsProvider } from '../data/AssetsProvider'
import { useTheme } from '../theme/ThemeProvider'

/** Assets' data and screens. A host such as Forge passes `embedded` and owns sign-in itself. */
export function AssetsShell({ embedded = false }: { embedded?: boolean }) {
  const { colors } = useTheme()

  return (
    <AssetsProvider>
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.page },
            headerTintColor: colors.ink,
            headerTitleStyle: { color: colors.ink },
            headerBackButtonDisplayMode: 'minimal',
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.page },
          }}
        >
          {/* One condition per screen: the Stack crashes on a Fragment child. */}
          {embedded ? null : <Stack.Screen name="login" options={{ headerShown: false }} />}
          {embedded ? null : <Stack.Screen name="reset-password" options={{ headerShown: false }} />}
          {embedded ? null : <Stack.Screen name="delete-account" options={{ headerShown: false }} />}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="profile" options={{ title: 'Profile' }} />
          <Stack.Screen name="new-account" options={{ title: 'Add account' }} />
          <Stack.Screen name="account/[id]" options={{ title: 'Account' }} />
          <Stack.Screen name="edit-account" options={{ title: 'Edit account' }} />
          <Stack.Screen name="new-transaction" options={{ title: 'Add transaction' }} />
          <Stack.Screen name="edit-transaction" options={{ title: 'Edit transaction' }} />
          <Stack.Screen name="transfer" options={{ title: 'Transfer' }} />
        </Stack>
        <ToastHost colors={colors} />
        <ConfirmHost colors={colors} />
      </View>
    </AssetsProvider>
  )
}
