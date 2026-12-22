import { Tabs } from 'expo-router'
import { CalendarTabIcon, RolesTabIcon, ThreadsTabIcon } from '../../components/TabIcons'
import { useChrome } from '../../ui/chrome'

export default function TabLayout() {
  const { colors } = useChrome()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen
        name="threads"
        options={{
          title: 'Threads',
          tabBarIcon: ({ color, size }) => (
            <ThreadsTabIcon color={typeof color === 'string' ? color : colors.ink} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="roles"
        options={{
          title: 'Roles',
          tabBarIcon: ({ color, size }) => (
            <RolesTabIcon color={typeof color === 'string' ? color : colors.ink} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ color, size }) => (
            <CalendarTabIcon color={typeof color === 'string' ? color : colors.ink} size={size} />
          ),
        }}
      />
    </Tabs>
  )
}
