import { Stack } from 'expo-router'
import { View } from 'react-native'
import { ConfirmHost, ToastHost } from '@rn/ui'
import { CalendarProvider } from '../data/CalendarProvider'
import { ThreadsProvider } from '../data/ThreadsProvider'
import { useTheme } from '../theme/ThemeProvider'

/** Threads' data and screens. A host such as Forge passes `embedded` and owns sign-in itself. */
export function ThreadsShell({ embedded = false }: { embedded?: boolean }) {
  const { colors } = useTheme()

  return (
    <ThreadsProvider>
      <CalendarProvider>
        <View style={{ flex: 1 }}>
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
            {/* One condition per screen: the Stack crashes on a Fragment child. */}
            {embedded ? null : <Stack.Screen name="login" options={{ headerShown: false }} />}
            {embedded ? null : <Stack.Screen name="reset-password" options={{ headerShown: false }} />}
            {embedded ? null : <Stack.Screen name="delete-account" options={{ headerShown: false }} />}
            {embedded ? null : <Stack.Screen name="index" options={{ headerShown: false }} />}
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
          <ToastHost colors={colors} />
          <ConfirmHost colors={colors} />
        </View>
      </CalendarProvider>
    </ThreadsProvider>
  )
}
