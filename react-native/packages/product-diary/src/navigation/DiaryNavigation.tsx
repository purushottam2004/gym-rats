import { Stack, useRouter, useSegments } from 'expo-router'
import { useEffect, type ReactNode } from 'react'
import { ActivityIndicator, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useAuth } from '@rn/auth'
import { ConfirmHost, ToastHost } from '@rn/ui'
import { Sidebar } from '../components/Sidebar'
import { NotesProvider } from '../lib/notes'
import { useTheme } from '../theme/ThemeProvider'
import {
  DiaryRoutesContext,
  embeddedDiaryRoutes,
  standaloneDiaryRoutes,
  type DiaryRoutes,
} from './diaryRoutes'

/** Narrowest browser window that fits the page tree beside a note. */
const SIDEBAR_FROM = 900

type Props = {
  /** When true, Forge (or another host) owns auth and login routes live outside this stack. */
  embedded: boolean
  routes?: DiaryRoutes
}

function AuthGate({
  embedded,
  routes,
  children,
}: {
  embedded: boolean
  routes: DiaryRoutes
  children: ReactNode
}) {
  const { ready, session, passwordRecovery, configError } = useAuth()
  const { colors } = useTheme()
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    if (embedded || !ready || configError) return
    const onLogin = segments[0] === 'login'
    const onReset = segments[0] === 'reset-password'
    if (passwordRecovery) {
      if (!onReset) router.replace(routes.resetPassword)
      return
    }
    const onDeleteAccount = segments[0] === 'delete-account'
    if (!session && !onLogin && !onReset && !onDeleteAccount) router.replace(routes.login)
    if (session && (onLogin || onReset)) router.replace(routes.home)
  }, [embedded, routes, ready, session, passwordRecovery, configError, segments, router])

  if (embedded) {
    return children
  }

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

  return children
}

export function DiaryNavigation({ embedded, routes: routesProp }: Props) {
  const routes = routesProp ?? (embedded ? embeddedDiaryRoutes : standaloneDiaryRoutes)
  const { session, passwordRecovery } = useAuth()
  const { colors } = useTheme()
  const segments = useSegments()
  const { width } = useWindowDimensions()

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
      {/* One condition per screen: the Stack crashes on a Fragment child. */}
      {!embedded ? <Stack.Screen name="login" options={{ headerShown: false }} /> : null}
      {!embedded ? <Stack.Screen name="reset-password" options={{ headerShown: false }} /> : null}
      {!embedded ? <Stack.Screen name="delete-account" options={{ headerShown: false }} /> : null}
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      <Stack.Screen name="note/[id]" options={{ title: '' }} />
      <Stack.Screen name="search" options={{ title: 'Search' }} />
    </Stack>
  )

  const onLoginRoute = !embedded && (segments[0] === 'login' || segments[0] === 'reset-password' || segments[0] === 'delete-account')
  const signedIn = embedded ? true : Boolean(session && !passwordRecovery && !onLoginRoute)
  const sidebar = Platform.OS === 'web' && width >= SIDEBAR_FROM && signedIn

  return (
    <AuthGate embedded={embedded} routes={routes}>
      <DiaryRoutesContext.Provider value={routes}>
      <NotesProvider>
        <View style={[styles.shell, { backgroundColor: colors.page }]}>
          {sidebar ? <Sidebar /> : null}
          <View style={styles.main}>{stack}</View>
          <ToastHost bottom={96} colors={colors} />
          <ConfirmHost colors={colors} />
        </View>
      </NotesProvider>
      </DiaryRoutesContext.Provider>
    </AuthGate>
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
  },
})