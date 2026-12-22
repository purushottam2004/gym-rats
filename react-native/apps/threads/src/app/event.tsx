import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useLayoutEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { DatePickerField } from '../components/DatePickerField'
import { TimePickerField } from '../components/TimePickerField'
import { useCalendar } from '../data/CalendarProvider'
import {
  ALL_DAY_REMINDERS,
  REPEATS,
  REPEAT_LABEL,
  TIMED_REMINDERS,
  moveStart,
  normalizeEventDraft,
  type CalendarEvent,
  type EventDraft,
} from '../lib/calendar'
import { confirmDelete } from '../lib/confirm'
import { deleteEvent, saveEvent } from '../lib/eventsDb'
import { localDate } from '../lib/localDate'
import { Banner, Field, PrimaryButton, Screen, SecondaryButton, useChrome } from '../ui/chrome'

function draftFor(event: CalendarEvent | undefined, day: string): EventDraft {
  if (!event) {
    // Next full hour, one hour long. Late evening stays inside the chosen day.
    const hour = Math.min(new Date().getHours() + 1, 22)
    const clock = (value: number) => `${String(value).padStart(2, '0')}:00`
    return {
      title: '',
      notes: '',
      allDay: false,
      startsOn: day,
      startTime: clock(hour),
      endsOn: day,
      endTime: clock(hour + 1),
      repeat: 'never',
      repeatUntil: null,
      remindMinutes: 10,
    }
  }
  return {
    title: event.title,
    notes: event.notes,
    allDay: !event.startTime,
    startsOn: event.startsOn,
    startTime: event.startTime ?? '09:00',
    endsOn: event.endsOn,
    endTime: event.endTime ?? '10:00',
    repeat: event.repeat,
    repeatUntil: event.repeatUntil,
    remindMinutes: event.remindMinutes,
  }
}

function EventForm({ event, day }: { event?: CalendarEvent; day: string }) {
  const { colors, styles } = useChrome()
  const router = useRouter()
  const { refresh } = useCalendar()
  const [draft, setDraft] = useState(() => draftFor(event, day))
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const reminders = draft.allDay ? ALL_DAY_REMINDERS : TIMED_REMINDERS

  const set = (patch: Partial<EventDraft>) => setDraft((current) => ({ ...current, ...patch }))

  function toggleAllDay() {
    const allDay = !draft.allDay
    // The two modes offer different reminders.
    set({ allDay, remindMinutes: draft.remindMinutes == null ? null : allDay ? 0 : 10 })
  }

  async function finish(request: Promise<string | null>) {
    setSaving(true)
    const message = await request
    if (message) {
      setSaving(false)
      setError(message)
      return
    }
    // Leave first, so a deleted event does not flash "not found".
    router.back()
    void refresh()
  }

  async function save() {
    if (saving) return
    const next = normalizeEventDraft(draft)
    if (!next.ok) {
      setError(next.error)
      return
    }
    await finish(saveEvent(event?.id ?? null, next.event))
  }

  async function remove() {
    if (saving || !event) return
    const ok = await confirmDelete(
      'Delete event',
      event.repeat === 'never' ? `Delete “${event.title}”?` : `Delete every date of “${event.title}”?`,
    )
    if (ok) await finish(deleteEvent(event.id))
  }

  return (
    <Screen>
      <Banner text={error} />
      <Field label="Title" onChangeText={(title) => set({ title })} value={draft.title} />

      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: draft.allDay }}
        onPress={toggleAllDay}
        style={[styles.card, local.toggle]}
      >
        <Text style={{ color: colors.ink, fontWeight: '600' }}>All day</Text>
        <Text style={styles.muted}>{draft.allDay ? 'On' : 'Off'}</Text>
      </Pressable>

      <Text style={styles.label}>Starts</Text>
      <View style={local.pair}>
        <View style={local.date}>
          <DatePickerField
            label="Start day"
            value={draft.startsOn}
            onChange={(startsOn) => setDraft((current) => moveStart(current, startsOn, current.startTime))}
          />
        </View>
        {draft.allDay ? null : (
          <View style={local.time}>
            <TimePickerField
              label="Start time"
              value={draft.startTime}
              onChange={(startTime) => setDraft((current) => moveStart(current, current.startsOn, startTime))}
            />
          </View>
        )}
      </View>

      <Text style={styles.label}>Ends</Text>
      <View style={local.pair}>
        <View style={local.date}>
          <DatePickerField label="End day" value={draft.endsOn} onChange={(endsOn) => set({ endsOn })} />
        </View>
        {draft.allDay ? null : (
          <View style={local.time}>
            <TimePickerField label="End time" value={draft.endTime} onChange={(endTime) => set({ endTime })} />
          </View>
        )}
      </View>

      <Text style={styles.label}>Repeat</Text>
      <Chips
        options={REPEATS.map((repeat) => ({ value: repeat, label: REPEAT_LABEL[repeat] }))}
        selected={draft.repeat}
        onSelect={(repeat) => set({ repeat })}
      />
      {draft.repeat === 'never' ? null : (
        <>
          <Chips
            options={[
              { value: false, label: 'Forever' },
              { value: true, label: 'Until a day' },
            ]}
            selected={draft.repeatUntil != null}
            onSelect={(until) => set({ repeatUntil: until ? (draft.repeatUntil ?? draft.startsOn) : null })}
          />
          {draft.repeatUntil ? (
            <DatePickerField
              label="Last day"
              value={draft.repeatUntil}
              onChange={(repeatUntil) => set({ repeatUntil })}
            />
          ) : null}
        </>
      )}

      <Text style={styles.label}>Reminder</Text>
      <Chips
        options={reminders.map((item) => ({ value: item.minutes, label: item.label }))}
        selected={draft.remindMinutes}
        onSelect={(remindMinutes) => set({ remindMinutes })}
      />

      <Field label="Notes" multiline onChangeText={(notes) => set({ notes })} value={draft.notes} />
      <PrimaryButton disabled={saving} label={saving ? 'Saving…' : 'Save'} onPress={() => void save()} />
      {event ? <SecondaryButton danger label="Delete event" onPress={() => void remove()} /> : null}
    </Screen>
  )
}

function Chips<T extends string | number | boolean | null>({
  options,
  selected,
  onSelect,
}: {
  options: { value: T; label: string }[]
  selected: T
  onSelect: (value: T) => void
}) {
  const { colors } = useChrome()
  return (
    <View style={local.chips}>
      {options.map((option) => {
        const on = option.value === selected
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            key={option.label}
            onPress={() => onSelect(option.value)}
            style={[
              local.chip,
              {
                borderColor: on ? colors.button : colors.lineStrong,
                backgroundColor: on ? colors.button : colors.card,
              },
            ]}
          >
            <Text style={{ color: on ? colors.buttonText : colors.ink, fontWeight: '600' }}>
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export default function EventScreen() {
  const { id, day } = useLocalSearchParams<{ id?: string; day?: string }>()
  const { ready, events } = useCalendar()
  const navigation = useNavigation()
  const event = id ? events.find((item) => item.id === id) : undefined

  useLayoutEffect(() => {
    navigation.setOptions({ title: id ? 'Edit event' : 'Add event' })
  }, [navigation, id])

  if (id && !event) {
    return (
      <Screen>
        <Banner text={ready ? 'Event not found' : 'Loading'} />
      </Screen>
    )
  }

  return <EventForm key={id ?? 'new'} event={event} day={day ?? localDate()} />
}

const local = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pair: { flexDirection: 'row', gap: 8 },
  date: { flex: 3 },
  time: { flex: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
})
