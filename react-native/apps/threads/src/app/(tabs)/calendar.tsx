import { getCalendars } from 'expo-localization'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { HeaderAddButton } from '../../components/HeaderAddButton'
import { ProfileAvatarButton } from '../../components/ProfileAvatarButton'
import { useCalendar } from '../../data/CalendarProvider'
import { useDeviceEvents } from '../../data/useDeviceEvents'
import {
  addDays,
  isDeviceEvent,
  monthGrid,
  occurrencesBetween,
  occursOn,
  shiftMonth,
  timeLabel,
} from '../../lib/calendar'
import { formatDay, localDate } from '../../lib/localDate'
import { useChrome } from '../../ui/chrome'

/** 0 = Sunday. The device setting counts from 1 = Sunday. */
function firstWeekday(): number {
  const day = getCalendars()[0]?.firstWeekday
  return day ? day - 1 : 0
}

export default function CalendarScreen() {
  const { colors, styles } = useChrome()
  const router = useRouter()
  const { ready, error, events, refresh } = useCalendar()
  const today = localDate()
  const [selected, setSelected] = useState(today)
  const [refreshing, setRefreshing] = useState(false)
  const weekStart = useMemo(() => firstWeekday(), [])

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  const month = selected.slice(0, 7)
  const days = useMemo(() => monthGrid(`${month}-01`, weekStart), [month, weekStart])
  const phone = useDeviceEvents(days[0], days[days.length - 1])
  const items = useMemo(
    () => occurrencesBetween([...events, ...phone.events], days[0], days[days.length - 1]),
    [events, phone.events, days],
  )
  const dayItems = items.filter((item) => occursOn(item, selected))
  const monthTitle = new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1).toLocaleDateString(
    undefined,
    { month: 'long', year: 'numeric' },
  )

  async function pull() {
    setRefreshing(true)
    await Promise.all([refresh(), phone.reload()])
    setRefreshing(false)
  }

  function goToMonth(delta: number) {
    const next = shiftMonth(selected, delta)
    setSelected(next.slice(0, 7) === today.slice(0, 7) ? today : next)
  }

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        <View style={local.titleRow}>
          <Text style={styles.title}>Calendar</Text>
          <View style={local.trailing}>
            <HeaderAddButton
              label="Add event"
              onPress={() => router.push({ pathname: '/event', params: { day: selected } })}
            />
            <ProfileAvatarButton />
          </View>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl onRefresh={() => void pull()} refreshing={refreshing} />}
      >
        <View style={local.monthRow}>
          <Text style={[local.month, { color: colors.ink }]}>{monthTitle}</Text>
          <Arrow label="Previous month" symbol="‹" onPress={() => goToMonth(-1)} />
          <Pressable accessibilityRole="button" onPress={() => setSelected(today)} hitSlop={8}>
            <Text style={[local.today, { color: colors.ink }]}>Today</Text>
          </Pressable>
          <Arrow label="Next month" symbol="›" onPress={() => goToMonth(1)} />
        </View>

        <View>
          <View style={local.week}>
            {days.slice(0, 7).map((day) => (
              <Text key={day} style={[local.weekday, { color: colors.muted }]}>
                {new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'narrow' })}
              </Text>
            ))}
          </View>
          {Array.from({ length: 6 }, (_, week) => (
            <View key={week} style={local.week}>
              {days.slice(week * 7, week * 7 + 7).map((day) => {
                const count = items.filter((item) => occursOn(item, day)).length
                const isSelected = day === selected
                const inMonth = day.startsWith(month)
                const ink = isSelected ? colors.buttonText : inMonth ? colors.ink : colors.muted
                return (
                  <Pressable
                    accessibilityLabel={`${formatDay(day)}, ${count} events`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    key={day}
                    onPress={() => setSelected(day)}
                    style={local.cell}
                  >
                    <View
                      style={[
                        local.day,
                        isSelected && { backgroundColor: colors.button },
                        !isSelected && day === today && { borderColor: colors.ink, borderWidth: 1 },
                      ]}
                    >
                      <Text style={{ color: ink, opacity: inMonth || isSelected ? 1 : 0.55 }}>
                        {Number(day.slice(8))}
                      </Text>
                      <View style={local.dots}>
                        {Array.from({ length: Math.min(count, 3) }, (_, dot) => (
                          <View key={dot} style={[local.dot, { backgroundColor: ink }]} />
                        ))}
                      </View>
                    </View>
                  </Pressable>
                )
              })}
            </View>
          ))}
        </View>

        <Text style={[local.dayTitle, { color: colors.ink }]}>
          {selected === addDays(today, 1) ? 'Tomorrow' : formatDay(selected)}
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {dayItems.length === 0 && !error ? (
          <Text style={styles.muted}>{ready ? 'Nothing on this day.' : 'Loading'}</Text>
        ) : null}
        {dayItems.map((item) => {
          const event = item.event
          const external = isDeviceEvent(event)
          return (
            <Pressable
              accessibilityRole={external ? undefined : 'button'}
              disabled={external}
              key={`${event.id}:${item.startsOn}`}
              onPress={() => router.push({ pathname: '/event', params: { id: event.id } })}
              style={[
                styles.card,
                external && { borderLeftWidth: 4, borderLeftColor: event.color ?? colors.lineStrong },
              ]}
            >
              <Text style={[local.name, { color: colors.ink }]}>{event.title}</Text>
              <Text style={styles.muted}>
                {timeLabel(item, selected)}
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
        })}
        {phone.access === 'denied' ? (
          <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.card}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>iPhone calendars are hidden</Text>
            <Text style={styles.muted}>Tap to open Settings and allow full calendar access.</Text>
          </Pressable>
        ) : null}
        {phone.access === 'failed' ? <Text style={styles.error}>Could not read iPhone calendars.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  )
}

function Arrow({ label, symbol, onPress }: { label: string; symbol: string; onPress: () => void }) {
  const { colors } = useChrome()
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" hitSlop={8} onPress={onPress} style={local.arrow}>
      <Text style={[local.arrowText, { color: colors.ink }]}>{symbol}</Text>
    </Pressable>
  )
}

const local = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  monthRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  month: { flex: 1, fontSize: 19, fontWeight: '700' },
  today: { fontWeight: '600' },
  arrow: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  arrowText: { fontSize: 24 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', paddingBottom: 4 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  day: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 2, height: 4, marginTop: 2 },
  dot: { width: 4, height: 4, borderRadius: 2 },
  dayTitle: { fontSize: 17, fontWeight: '700' },
  name: { fontSize: 17, fontWeight: '700' },
})
