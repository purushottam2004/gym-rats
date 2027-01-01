import { Stack, useRouter, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { AuthProvider, useAuth } from '@rn/auth'
import { ConfirmHost, ToastHost } from '@rn/ui'
import { AssetsProvider } from '../data/AssetsProvider'
import { ThemeProvider, useTheme } from '../theme/ThemeProvider'

function Navigation() {
  const { ready, session, passwordRecovery, configError } = useAuth()
  const { colors } = useTheme()
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    if (!ready || configError) return
    const onLogin = segments[0] === 'login'
    const onReset = segments[0] === 'reset-password'
    if (passwordRecovery) {
      if (!onReset) router.replace('/reset-password')
      return
    }
    const onDeleteAccount = segments[0] === 'delete-account'
    if (!session && !onLogin && !onReset && !onDeleteAccount) router.replace('/login')
    if (session && (onLogin || onReset)) router.replace('/')
  }, [ready, session, passwordRecovery, configError, segments, router])

  if (!ready) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.page }]}>
        <ActivityIndicator color={colors.ink} />
        <Text style={{ color: colors.muted }}>Signing you in</Text>
      </View>
    )
  }

  if (configError) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.page }]}>
        <Text style={{ color: colors.danger, textAlign: 'center' }}>{configError}</Text>
      </View>
    )
  }

  const stack = (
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
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      <Stack.Screen name="delete-account" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      <Stack.Screen name="new-account" options={{ title: 'Add account' }} />
      <Stack.Screen name="account/[id]" options={{ title: 'Account' }} />
      <Stack.Screen name="edit-account" options={{ title: 'Edit account' }} />
      <Stack.Screen name="new-transaction" options={{ title: 'Add transaction' }} />
      <Stack.Screen name="edit-transaction" options={{ title: 'Edit transaction' }} />
      <Stack.Screen name="transfer" options={{ title: 'Transfer' }} />
    </Stack>
  )

  return (
    <AssetsProvider>
      <View style={{ flex: 1 }}>
        {stack}
        <ToastHost colors={colors} />
        <ConfirmHost colors={colors} />
      </View>
    </AssetsProvider>
  )
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Navigation />
      </AuthProvider>
    </ThemeProvider>
  )
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    backgroundColor: '#f7f4ef',
  },
  muted: {
    color: '#6b645c',
  },
  error: {
    color: '#b42318',
    textAlign: 'center',
  },
})
