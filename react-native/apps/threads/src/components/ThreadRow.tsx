import { Pressable, Text, StyleSheet } from 'react-native'
import { formatLocalDateTime, roleNames, STATUS_LABEL, type Role, type Thread } from '../lib/model'
import { formatThreadDeadlineLabel } from '../lib/threadReminders'
import { useChrome } from '../ui/chrome'

export function ThreadRow({
  thread,
  roles,
  onPress,
}: {
  thread: Thread
  roles: Role[]
  onPress: () => void
}) {
  const { colors } = useChrome()
  const names = roleNames(roles, thread.roleIds).join(', ')
  const deadline = formatThreadDeadlineLabel(thread.dueOn, thread.dueTime)
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}
    >
      <Text style={[styles.name, { color: colors.ink }]}>{thread.name}</Text>
      <Text style={[styles.meta, { color: colors.muted }]}>
        {STATUS_LABEL[thread.status]} · {formatLocalDateTime(thread.touchedAt)}
      </Text>
      {thread.dueOn ? (
        <Text style={{ color: colors.muted }}>
          Due {deadline}
          {thread.remindEnabled ? ' · Notify' : ''}
        </Text>
      ) : null}
      {thread.latestEntry ? <Text style={{ color: colors.ink }}>{thread.latestEntry}</Text> : null}
      {names ? <Text style={{ color: colors.muted }}>{names}</Text> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  name: { fontSize: 17, fontWeight: '700' },
  meta: {},
})
