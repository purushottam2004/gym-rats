import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { AppState, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { EventCard, PhoneCalendarNotice } from '../../components/EventCard'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { ThreadRow } from '../../components/ThreadRow'
import { useCalendar } from '../../data/CalendarProvider'
import { useThreads } from '../../data/ThreadsProvider'
import { useDeviceEvents } from '../../data/useDeviceEvents'
import { useThreadStatus } from '../../data/useThreadStatus'
import { occurrencesBetween } from '../../lib/calendar'
import { localDate } from '../../lib/localDate'
import { dueThreads, type Thread } from '../../lib/model'
import { useChrome } from '../../ui/chrome'

export default function TodayScreen() {
  const { colors, styles } = useChrome()
  const router = useRouter()
  const { ready, error, roles, threads, refresh } = useThreads()
  const calendar = useCalendar()
  const { statusError, setStatus } = useThreadStatus()
  const [now, setNow] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)
  const refreshCalendar = calendar.refresh
  const today = localDate(now)
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const phone = useDeviceEvents(today, today)

  const reload = useCallback(async () => {
    setNow(new Date())
    await Promise.all([refresh(), refreshCalendar()])
  }, [refresh, refreshCalendar])

  useFocusEffect(
    useCallback(() => {
      void reload()
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') void reload()
      })
      return () => subscription.remove()
    }, [reload]),
  )

  const { overdue, dueToday } = dueThreads(threads, roles, today, clock)
  const events = useMemo(
    () => occurrencesBetween([...calendar.events, ...phone.events], today, today),
    [calendar.events, phone.events, today],
  )
  const loading = !ready || !calendar.ready
  const failure = statusError ?? error ?? calendar.error
  const empty = overdue.length === 0 && dueToday.length === 0 && events.length === 0

  async function pull() {
    setRefreshing(true)
    await Promise.all([reload(), phone.reload()])
    setRefreshing(false)
  }

  function section(title: string, list: Thread[]) {
    if (list.length === 0) return null
    return (
      <>
        <Text style={[local.section, { color: colors.ink }]}>{title}</Text>
        {list.map((thread) => (
          <ThreadRow
            key={thread.id}
            onComplete={() => void setStatus(thread.id, 'done')}
            onPress={() => router.push(`/thread/${thread.id}`)}
            onReopen={() => void setStatus(thread.id, 'doing')}
            roles={roles}
            thread={thread}
          />
        ))}
      </>
    )
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        <View style={local.titleRow}>
          <Text style={styles.title}>Today</Text>
          <ProfileAvatarButton />
        </View>
        <Text style={styles.muted}>
          {now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl onRefresh={() => void pull()} refreshing={refreshing} />}
      >
        {failure ? <Text style={styles.error}>{failure}</Text> : null}
        {loading ? <Text style={styles.muted}>Loading</Text> : null}
        {section('Overdue', overdue)}
        {section('Due today', dueToday)}
        {events.length > 0 ? <Text style={[local.section, { color: colors.ink }]}>Events</Text> : null}
        {events.map((item) => (
          <EventCard day={today} item={item} key={`${item.event.id}:${item.startsOn}`} />
        ))}
        {!loading && !failure && empty ? <Text style={styles.muted}>Nothing due and no events today.</Text> : null}
        <PhoneCalendarNotice access={phone.access} />
      </ScrollView>
    </SafeAreaView>
  )
}

const local = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  section: { fontSize: 17, fontWeight: '700' },
})
