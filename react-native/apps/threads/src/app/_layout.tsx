import { Stack, useRouter, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { AuthProvider, useAuth } from '@rn/auth'
import { ThreadsProvider } from '../data/ThreadsProvider'

function Navigation() {
  const { ready, session, configError } = useAuth()
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    if (!ready || configError) return
    const onLogin = segments[0] === 'login'
    const atRoot = segments[0] == null || segments[0] === 'index'
    if (!session && !onLogin) router.replace('/login')
    if (session && (onLogin || atRoot)) router.replace('/threads')
  }, [ready, session, configError, segments, router])

  if (!ready) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator />
        <Text style={styles.muted}>Signing you in</Text>
      </View>
    )
  }

  if (configError) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>{configError}</Text>
      </View>
    )
  }

  const stack = (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="index" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="new-role" />
      <Stack.Screen name="role/[id]" />
      <Stack.Screen name="rename-role" />
      <Stack.Screen name="new-thread" />
      <Stack.Screen name="rename-thread" />
      <Stack.Screen name="thread-roles" />
      <Stack.Screen name="new-entry" />
      <Stack.Screen name="edit-entry" />
      <Stack.Screen name="thread/[id]" />
    </Stack>
  )

  return <ThreadsProvider>{stack}</ThreadsProvider>
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <Navigation />
    </AuthProvider>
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
