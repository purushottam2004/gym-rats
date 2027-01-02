import { Stack, useRouter, useSegments, type Href } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { AuthProvider, useAuth } from '@rn/auth'
import { ConfirmHost, HostedAppProvider, ToastHost } from '@rn/ui'
import { syncAppsWidget } from '../lib/widget'
import { ThemeProvider, useTheme } from '../theme/ThemeProvider'

function Navigation() {
  const { ready, session, passwordRecovery, configError } = useAuth()
  const { colors } = useTheme()
  const segments = useSegments()
  const router = useRouter()
  const host = useMemo(() => ({ openAllApps: () => router.dismissTo('/apps' as Href) }), [router])

  useEffect(() => {
    void syncAppsWidget()
  }, [])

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

  return (
    <HostedAppProvider value={host}>
      <View style={{ flex: 1 }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.page },
            headerTintColor: colors.ink,
            headerTitleStyle: { color: colors.ink },
            headerBackButtonDisplayMode: 'minimal',
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.page },
            // Back out of an app only from the left edge, so row swipes inside it stay put.
            fullScreenGestureEnabled: false,
          }}
        >
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="reset-password" options={{ headerShown: false }} />
          <Stack.Screen name="delete-account" options={{ headerShown: false }} />
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="apps" options={{ title: 'Forge', headerShown: false }} />
          <Stack.Screen name="(echo)" options={{ headerShown: false }} />
          <Stack.Screen name="(threads)" options={{ headerShown: false }} />
          <Stack.Screen name="(assets)" options={{ headerShown: false }} />
          <Stack.Screen name="product/diary" options={{ headerShown: false }} />
          <Stack.Screen name="open/[app]" options={{ headerShown: false }} />
          <Stack.Screen name="forge-profile" options={{ title: 'Profile' }} />
        </Stack>
        <ToastHost colors={colors} />
        <ConfirmHost colors={colors} />
      </View>
    </HostedAppProvider>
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
  },
})