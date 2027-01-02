import { useRouter, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { AuthProvider, useAuth } from '@rn/auth'
import { ThreadsShell } from '../navigation/ThreadsShell'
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

  return <ThreadsShell />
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
