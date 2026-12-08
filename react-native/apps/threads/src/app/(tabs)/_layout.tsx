import { Tabs } from 'expo-router'
import { colors } from '../../ui/chrome'

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen name="threads" options={{ title: 'Threads' }} />
      <Tabs.Screen name="roles" options={{ title: 'Roles' }} />
    </Tabs>
  )
}
