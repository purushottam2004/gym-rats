import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { DatePickerField } from '../components/DatePickerField'
import { TimePickerField } from '../components/TimePickerField'
import { useThreads } from '../data/ThreadsProvider'
import { confirmDelete } from '../lib/confirm'
import { setThreadDeadline } from '../lib/db'
import { localDate } from '../lib/localDate'
import type { Thread } from '../lib/model'
import {
  formatReminderTime,
  normalizeThreadDeadlineInput,
  parseReminderTime,
} from '../lib/threadReminders'
import {
  Banner,
  PrimaryButton,
  Screen,
  SecondaryButton,
  useChrome,
} from '../ui/chrome'

function ThreadDeadlineForm({ thread }: { thread: Thread }) {
  const { colors, styles } = useChrome()
  const router = useRouter()
  const { refresh } = useThreads()

  const [dueOn, setDueOn] = useState(thread.dueOn ?? localDate())
  const [dueTime, setDueTime] = useState(
    thread.dueTime
      ? formatReminderTime(parseReminderTime(thread.dueTime) ?? { hour: 9, minute: 0 })
      : '09:00',
  )
  const [remindEnabled, setRemindEnabled] = useState(thread.remindEnabled)
  const [everyMinutes, setEveryMinutes] = useState(
    thread.remindEveryMinutes != null ? String(thread.remindEveryMinutes) : '',
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (saving) return
    const next = normalizeThreadDeadlineInput({
      dueOn,
      dueTime,
      remindEnabled,
      everyMinutesText: everyMinutes,
    })
    if (!next.ok) {
      setError(next.error)
      return
    }
    setSaving(true)
    const message = await setThreadDeadline({
      id: thread.id,
      dueOn: next.due_on,
      dueTime: next.due_time,
      remindEnabled: next.remind_enabled,
      remindEveryMinutes: next.remind_every_minutes,
    })
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  async function clear() {
    if (saving) return
    const ok = await confirmDelete(
      'Clear deadline',
      'Remove the deadline and notifications for this thread?',
      'Clear',
    )
    if (!ok) return
    setSaving(true)
    const message = await setThreadDeadline({
      id: thread.id,
      dueOn: null,
      dueTime: null,
      remindEnabled: false,
      remindEveryMinutes: null,
    })
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  return (
    <Screen>
      <Banner text={error} />
      <Text style={styles.muted}>
        Local notifications on this device. First at the deadline time; optional repeats while the
        thread is not Done.
      </Text>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.label}>Day</Text>
          <DatePickerField onChange={setDueOn} value={dueOn} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.label}>Time</Text>
          <TimePickerField onChange={setDueTime} value={dueTime} />
        </View>
      </View>
      <Text style={styles.label}>Reminders</Text>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: remindEnabled }}
        onPress={() => setRemindEnabled((value) => !value)}
        style={[
          styles.card,
          {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          },
        ]}
      >
        <Text style={{ color: colors.ink, fontWeight: '600' }}>Notify me</Text>
        <Text style={styles.muted}>{remindEnabled ? 'On' : 'Off'}</Text>
      </Pressable>
      {remindEnabled ? (
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>Then every (minutes)</Text>
          <Text style={styles.muted}>Leave blank for a single reminder. Minimum 5 minutes.</Text>
          <TextInput
            keyboardType="number-pad"
            onChangeText={setEveryMinutes}
            placeholder="30"
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={everyMinutes}
          />
        </View>
      ) : null}
      <PrimaryButton disabled={saving} label={saving ? 'Saving…' : 'Save'} onPress={() => void save()} />
      {thread.dueOn ? (
        <SecondaryButton danger label="Clear deadline" onPress={() => void clear()} />
      ) : null}
    </Screen>
  )
}

export default function ThreadDeadlineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { threads } = useThreads()
  const thread = threads.find((item) => item.id === id)

  if (!thread) {
    return (
      <Screen>
        <Banner text="Thread not found" />
      </Screen>
    )
  }

  return <ThreadDeadlineForm key={thread.id} thread={thread} />
}
