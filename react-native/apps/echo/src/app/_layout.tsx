import { Stack, useRouter, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { AppState, Platform, Text, View } from 'react-native'
import { AuthProvider, useAuth } from '../auth/AuthProvider'
import { FeatureUpdatesProvider } from '../auth/FeatureUpdatesProvider'
import { BrandLoader } from '../components/BrandLoader'
import { FeatureUpdateNotifier } from '../components/FeatureUpdateNotifier'
import { NutrientReminderNotifier } from '../components/NutrientReminderNotifier'
import { OtaUpdateNotifier } from '../components/OtaUpdateNotifier'
import { syncPendingSets } from '../lib/gym'
import { registerOfflineWeb } from '../lib/offlineWeb'
import { ThemeProvider, useScreenStyles } from '../theme/ThemeProvider'

function Navigation() {
  const screen = useScreenStyles()
  const { ready, session, passwordRecovery, configError } = useAuth()
  const segments = useSegments()
  const router = useRouter()
  const userId = session?.user.id

  // Send sets logged without internet as soon as there is a connection again.
  useEffect(() => {
    if (!userId) return
    const sync = () => void syncPendingSets()
    sync()
    const timer = setInterval(sync, 15_000)
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync()
    })
    const web = Platform.OS === 'web' && typeof window !== 'undefined' ? window : null
    web?.addEventListener('online', sync)
    return () => {
      clearInterval(timer)
      app.remove()
      web?.removeEventListener('online', sync)
    }
  }, [userId])

  useEffect(() => {
    if (!ready || configError) return
    const onLogin = segments[0] === 'login'
    const onReset = segments[0] === 'reset-password'
    const onDeleteAccount = segments[0] === 'delete-account'
    const onScrollSmoke = __DEV__ && segments[0] === 'scroll-smoke'
    const onChromePreview = __DEV__ && segments[0] === 'chrome-preview'
    if (passwordRecovery) {
      if (!onReset) router.replace('/reset-password')
      return
    }
    if (!session && !onLogin && !onReset && !onDeleteAccount && !onScrollSmoke && !onChromePreview) {
      router.replace('/login')
    }
    if (session && (onLogin || onReset)) router.replace('/diet')
  }, [ready, session, passwordRecovery, configError, segments, router])

  if (!ready) {
    return (
      <View style={screen.centered}>
        <BrandLoader label="Signing you in" size="lg" />
      </View>
    )
  }

  if (configError) {
    return (
      <View style={screen.centered}>
        <Text style={screen.error}>{configError}</Text>
      </View>
    )
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // iOS 26+ defaults full-screen back swipes; keep back on the extreme left edge
        // so chapter/habit card swipes do not pop the screen.
        fullScreenGestureEnabled: false,
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="reset-password" />
      <Stack.Screen name="delete-account" />
      <Stack.Screen name="scroll-smoke" />
      <Stack.Screen name="chrome-preview" />
      <Stack.Screen name="index" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="add-food" />
      <Stack.Screen name="log-other" />
      <Stack.Screen name="food-catalog" />
      <Stack.Screen name="nutrient-goals" />
      <Stack.Screen name="new-food" />
      <Stack.Screen name="new-composition" />
      <Stack.Screen name="add-set" />
      <Stack.Screen name="lift-catalog" />
      <Stack.Screen name="weekday-lifts" />
      <Stack.Screen name="import-schedule" />
      <Stack.Screen name="new-lift" />
      <Stack.Screen name="manage-muscles" />
      <Stack.Screen name="edit-muscle" />
      <Stack.Screen name="manage-habits" />
      <Stack.Screen name="edit-habit" />
      <Stack.Screen name="manage-habit-sections" />
      <Stack.Screen name="edit-habit-section" />
      <Stack.Screen name="habit/[id]" />
      <Stack.Screen name="new-group" />
      <Stack.Screen name="new-post" />
      <Stack.Screen name="new-book" />
      <Stack.Screen name="book/[id]" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="edit-name" />
      <Stack.Screen name="edit-photo" />
      <Stack.Screen name="group/[id]" />
      <Stack.Screen name="member/[id]" />
      <Stack.Screen name="blocked-users" />
      <Stack.Screen name="reports" />
    </Stack>
  )
}

export default function RootLayout() {
  useEffect(() => registerOfflineWeb(), [])

  return (
    <ThemeProvider>
      <AuthProvider>
        <FeatureUpdatesProvider>
          <OtaUpdateNotifier />
          <FeatureUpdateNotifier />
          <NutrientReminderNotifier />
          <Navigation />
        </FeatureUpdatesProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
