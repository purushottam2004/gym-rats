import { useRouter, useSegments } from 'expo-router'
import { useEffect } from 'react'
import { Text, View } from 'react-native'
import { AuthProvider, useAuth } from '../auth/AuthProvider'
import { FeatureUpdatesProvider } from '../auth/FeatureUpdatesProvider'
import { BrandLoader } from '../components/BrandLoader'
import { FeatureUpdateNotifier } from '../components/FeatureUpdateNotifier'
import { NutrientReminderNotifier } from '../components/NutrientReminderNotifier'
import { OtaUpdateNotifier } from '../components/OtaUpdateNotifier'
import { registerOfflineWeb } from '../lib/offlineWeb'
import { useSyncPendingSets } from '../lib/useSyncPendingSets'
import { EchoStack } from '../navigation/EchoStack'
import { ThemeProvider, useScreenStyles } from '../theme/ThemeProvider'

function Navigation() {
  const screen = useScreenStyles()
  const { ready, session, passwordRecovery, configError } = useAuth()
  const segments = useSegments()
  const router = useRouter()
  const userId = session?.user.id

  useSyncPendingSets(userId)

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

  return <EchoStack />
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
