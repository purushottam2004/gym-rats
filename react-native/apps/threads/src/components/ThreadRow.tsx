import { SwipeRow } from '@rn/ui'
import { Pressable, Text, StyleSheet } from 'react-native'
import { formatShortTime, roleNames, STATUS_LABEL, type Role, type Thread } from '../lib/model'
import { formatThreadDeadlineLabel } from '../lib/threadReminders'
import { useChrome } from '../ui/chrome'
import { CheckIcon, UndoIcon } from './Icons'

const INDENT = 18
const MAX_INDENT_LEVELS = 4

export function ThreadRow({
  thread,
  roles,
  onPress,
  onComplete,
  onReopen,
  depth = 0,
  childCount = 0,
  expanded = false,
  onToggle,
}: {
  thread: Thread
  roles: Role[]
  onPress: () => void
  /** Swipe right on an unfinished thread. */
  onComplete: () => void
  /** Swipe left on a done thread. */
  onReopen: () => void
  depth?: number
  childCount?: number
  expanded?: boolean
  onToggle?: () => void
}) {
  const { colors } = useChrome()
  const names = roleNames(roles, thread.roleIds).join(', ')
  const deadline = formatThreadDeadlineLabel(thread.dueOn, thread.dueTime)
  const done = thread.status === 'done'
  return (
    <SwipeRow
      right={
        done
          ? undefined
          : {
              onSwipe: onComplete,
              background: colors.completeBg,
              chip: colors.completeBorder,
              icon: <CheckIcon color="#ffffff" />,
            }
      }
      left={
        done
          ? {
              onSwipe: onReopen,
              background: colors.selected,
              chip: colors.muted,
              icon: <UndoIcon color={colors.card} size={20} />,
            }
          : undefined
      }
      style={[styles.clip, { marginLeft: Math.min(depth, MAX_INDENT_LEVELS) * INDENT }]}
      rowStyle={[styles.card, { backgroundColor: colors.card, borderColor: colors.line }]}
    >
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.body}>
        <Text
          numberOfLines={2}
          style={[styles.name, { color: done ? colors.muted : colors.ink }, done && styles.struck]}
        >
          {thread.name}
        </Text>
        {thread.latestEntry ? (
          <Text numberOfLines={1} style={{ color: colors.ink }}>
            {thread.latestEntry}
          </Text>
        ) : null}
        <Text numberOfLines={1} style={[styles.meta, { color: colors.muted }]}>
          {thread.status === 'waiting' || thread.status === 'blocked' ? (
            <Text style={[styles.flag, { color: colors.ink }]}>
              {STATUS_LABEL[thread.status]}
              {' · '}
            </Text>
          ) : null}
          {[
            thread.dueOn ? `Due ${deadline}${thread.remindEnabled ? ' · Notify' : ''}` : '',
            formatShortTime(thread.touchedAt),
            names,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </Pressable>
      {childCount > 0 && onToggle ? (
        <Pressable
          accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} child threads of ${thread.name}`}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={onToggle}
          style={styles.toggle}
        >
          <Text style={[styles.chevron, { color: colors.ink }]}>{expanded ? '▾' : '▸'}</Text>
          <Text style={{ color: colors.muted }}>{childCount}</Text>
        </Pressable>
      ) : null}
    </SwipeRow>
  )
}

const styles = StyleSheet.create({
  clip: { borderRadius: 12 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
  },
  body: { flex: 1, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
  name: { fontSize: 16, fontWeight: '700' },
  struck: { textDecorationLine: 'line-through' },
  meta: { fontSize: 13 },
  flag: { fontWeight: '700' },
  toggle: { minWidth: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  chevron: { fontSize: 20 },
})
