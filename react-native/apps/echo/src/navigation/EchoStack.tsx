import { Stack } from 'expo-router'

/** Echo's screens. A host such as Forge passes `embedded` and owns sign-in itself. */
export function EchoStack({ embedded = false }: { embedded?: boolean }) {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // iOS 26+ defaults full-screen back swipes; keep back on the extreme left edge
        // so chapter/habit card swipes do not pop the screen.
        fullScreenGestureEnabled: false,
      }}
    >
      {/* One condition per screen: the Stack crashes on a Fragment child. */}
      {embedded ? null : <Stack.Screen name="login" />}
      {embedded ? null : <Stack.Screen name="reset-password" />}
      {embedded ? null : <Stack.Screen name="delete-account" />}
      {embedded ? null : <Stack.Screen name="scroll-smoke" />}
      {embedded ? null : <Stack.Screen name="chrome-preview" />}
      {embedded ? null : <Stack.Screen name="index" />}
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
