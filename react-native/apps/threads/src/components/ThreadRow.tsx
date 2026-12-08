import { Pressable, Text, StyleSheet } from 'react-native'
import { formatLocalDateTime, roleNames, STATUS_LABEL, type Role, type Thread } from '../lib/model'
import { colors } from '../ui/chrome'

export function ThreadRow({
  thread,
  roles,
  onPress,
}: {
  thread: Thread
  roles: Role[]
  onPress: () => void
}) {
  const names = roleNames(roles, thread.roleIds).join(', ')
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.card}>
      <Text style={styles.name}>{thread.name}</Text>
      <Text style={styles.meta}>
        {STATUS_LABEL[thread.status]} · {formatLocalDateTime(thread.touchedAt)}
      </Text>
      {thread.latestEntry ? <Text style={styles.entry}>{thread.latestEntry}</Text> : null}
      {names ? <Text style={styles.roles}>{names}</Text> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 4,
  },
  name: { fontSize: 17, fontWeight: '700', color: colors.ink },
  meta: { color: colors.muted },
  entry: { color: colors.ink },
  roles: { color: colors.muted },
})
