import { Tabs } from 'expo-router'
import { Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { CalendarTabIcon, RolesTabIcon, ThreadsTabIcon, TodayTabIcon } from '../../components/TabIcons'
import { useChrome } from '../../ui/chrome'

export default function TabLayout() {
  const { colors } = useChrome()
  const { bottom } = useSafeAreaInsets()
  // The default web tab bar is too short for its labels and cuts the y off Today.
  const webHeight = Platform.OS === 'web' ? { height: 60 + bottom } : null
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line, ...webHeight },
      }}
    >
      <Tabs.Screen
        name="today"
        options={{
          title: 'Today',
          tabBarIcon: ({ color, size }) => (
            <TodayTabIcon color={typeof color === 'string' ? color : colors.ink} size={size} />
          ),
        }}
      />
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
