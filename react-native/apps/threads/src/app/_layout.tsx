import { Stack, useRouter, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { AuthProvider, useAuth } from '@rn/auth'
import { ConfirmHost, ToastHost } from '@rn/ui'
import { CalendarProvider } from '../data/CalendarProvider'
import { ThreadsProvider } from '../data/ThreadsProvider'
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
    const atRoot = segments[0] == null || segments[0] === 'index'
    if (passwordRecovery) {
      if (!onReset) router.replace('/reset-password')
      return
    }
    const onDeleteAccount = segments[0] === 'delete-account'
    if (!session && !onLogin && !onReset && !onDeleteAccount) router.replace('/login')
    if (session && (onLogin || onReset || atRoot)) router.replace('/threads')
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
        // Back swipes stay on the left edge, so swiping a thread row does not leave the screen.
        fullScreenGestureEnabled: false,
        contentStyle: { backgroundColor: colors.page },
      }}
    >
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="reset-password" options={{ headerShown: false }} />
      <Stack.Screen name="delete-account" options={{ headerShown: false }} />
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      <Stack.Screen name="new-role" options={{ title: 'Add role' }} />
      <Stack.Screen name="role/[id]" options={{ title: 'Role' }} />
      <Stack.Screen name="rename-role" options={{ title: 'Rename role' }} />
      <Stack.Screen name="new-thread" options={{ title: 'Add thread' }} />
      <Stack.Screen name="rename-thread" options={{ title: 'Rename thread' }} />
      <Stack.Screen name="thread-roles" options={{ title: 'Roles' }} />
      <Stack.Screen name="thread-chapter" options={{ title: 'Book chapter' }} />
      <Stack.Screen name="thread-deadline" options={{ title: 'Deadline' }} />
      <Stack.Screen name="new-entry" options={{ title: 'Add log entry' }} />
      <Stack.Screen name="edit-entry" options={{ title: 'Edit log entry' }} />
      <Stack.Screen name="thread/[id]" options={{ title: 'Thread' }} />
      <Stack.Screen name="event" options={{ title: 'Event' }} />
    </Stack>
  )

  return (
    <ThreadsProvider>
      <CalendarProvider>
        <View style={{ flex: 1 }}>
          {stack}
          <ToastHost colors={colors} />
          <ConfirmHost colors={colors} />
        </View>
      </CalendarProvider>
    </ThreadsProvider>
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
