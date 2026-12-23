import { Stack, useRouter, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { AuthProvider, useAuth } from '@rn/auth'
import { ConfirmHost, ToastHost } from '@rn/ui'
import { Sidebar } from '../components/Sidebar'
import { NotesProvider } from '../lib/notes'
import { ThemeProvider, useTheme } from '../theme/ThemeProvider'

/** Narrowest browser window that fits the page tree beside a note. */
const SIDEBAR_FROM = 900

function Navigation() {
  const { ready, session, passwordRecovery, configError } = useAuth()
  const { colors } = useTheme()
  const segments = useSegments()
  const router = useRouter()
  const { width } = useWindowDimensions()

  useEffect(() => {
    if (!ready || configError) return
    const onLogin = segments[0] === 'login'
    const onReset = segments[0] === 'reset-password'
    if (passwordRecovery) {
      if (!onReset) router.replace('/reset-password')
      return
    }
    if (!session && !onLogin && !onReset) router.replace('/login')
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
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      <Stack.Screen name="note/[id]" options={{ title: '' }} />
      <Stack.Screen name="search" options={{ title: 'Search' }} />
    </Stack>
  )

  const signedIn = session && !passwordRecovery && segments[0] !== 'login' && segments[0] !== 'reset-password'
  const sidebar = Platform.OS === 'web' && width >= SIDEBAR_FROM && signedIn

  // The stack keeps its place in the tree, so resizing never remounts it.
  return (
    <NotesProvider>
      <View style={[styles.shell, { backgroundColor: colors.page }]}>
        {sidebar ? <Sidebar /> : null}
        <View style={styles.main}>{stack}</View>
        <ToastHost bottom={96} colors={colors} />
        <ConfirmHost colors={colors} />
      </View>
    </NotesProvider>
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
  shell: { flex: 1, flexDirection: 'row' },
  main: { flex: 1 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    backgroundColor: '#f7f4ef',
  },
})
