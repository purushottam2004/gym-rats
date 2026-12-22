import { Tabs } from 'expo-router'
import { useTheme } from '../../theme/ThemeProvider'

export default function TabLayout() {
  const { colors } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Notes', tabBarIcon: () => null }} />
    </Tabs>
  )
}
