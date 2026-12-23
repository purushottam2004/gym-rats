import { useRouter } from 'expo-router'
import { Linking, Pressable, StyleSheet, Text } from 'react-native'
import type { DeviceCalendarResult } from '../lib/deviceCalendar'
import { isDeviceEvent, timeLabel, type Occurrence } from '../lib/calendar'
import { useChrome } from '../ui/chrome'

/** One event on one of its days. Your own events open; phone events are read-only. */
export function EventCard({ item, day }: { item: Occurrence; day: string }) {
  const { colors, styles } = useChrome()
  const router = useRouter()
  const event = item.event
  const external = isDeviceEvent(event)
  return (
    <Pressable
      accessibilityRole={external ? undefined : 'button'}
      disabled={external}
      onPress={() => router.push({ pathname: '/event', params: { id: event.id } })}
      style={[
        styles.card,
        external && { borderLeftWidth: 4, borderLeftColor: event.color ?? colors.lineStrong },
      ]}
    >
      <Text style={[local.name, { color: colors.ink }]}>{event.title}</Text>
      <Text style={styles.muted}>
        {timeLabel(item, day)}
        {external ? ` · ${event.calendarName}` : ''}
        {event.repeat === 'never' ? '' : ' · Repeats'}
        {event.remindMinutes == null ? '' : ' · Notify'}
      </Text>
      {(external ? event.location : event.notes) ? (
        <Text numberOfLines={2} style={{ color: colors.ink }}>
          {external ? event.location : event.notes}
        </Text>
      ) : null}
    </Pressable>
  )
}

/** Says why phone events are missing, when they are. */
export function PhoneCalendarNotice({ access }: { access: DeviceCalendarResult['access'] }) {
  const { colors, styles } = useChrome()
  if (access === 'denied') {
    return (
      <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.card}>
        <Text style={{ color: colors.ink, fontWeight: '600' }}>iPhone calendars are hidden</Text>
        <Text style={styles.muted}>Tap to open Settings and allow full calendar access.</Text>
      </Pressable>
    )
  }
  if (access === 'failed') return <Text style={styles.error}>Could not read iPhone calendars.</Text>
  return null
}

const local = StyleSheet.create({
  name: { fontSize: 17, fontWeight: '700' },
})
