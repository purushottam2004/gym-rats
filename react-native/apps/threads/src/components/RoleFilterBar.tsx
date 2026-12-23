import { Pressable, ScrollView, StyleSheet, Text } from 'react-native'
import type { Role } from '../lib/model'
import { useChrome } from '../ui/chrome'
import { CheckIcon } from './Icons'

/** Tickable roles above the thread list. */
export function RoleFilterBar({
  roles,
  ticked,
  primaryId,
  onToggle,
  onToggleAll,
}: {
  roles: Role[]
  ticked: ReadonlySet<string>
  primaryId: string | null
  onToggle: (id: string) => void
  onToggleAll: () => void
}) {
  const all = roles.length > 0 && roles.every((role) => ticked.has(role.id))
  return (
    <ScrollView
      contentContainerStyle={styles.row}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.bar}
    >
      <Chip checked={all} label="All" onPress={onToggleAll} />
      {roles.map((role) => (
        <Chip
          checked={ticked.has(role.id)}
          key={role.id}
          label={role.id === primaryId ? `${role.name} ★` : role.name}
          onPress={() => onToggle(role.id)}
        />
      ))}
    </ScrollView>
  )
}

function Chip({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  const { colors } = useChrome()
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: checked ? colors.ink : colors.lineStrong,
          backgroundColor: checked ? colors.selected : colors.card,
        },
      ]}
    >
      {checked ? <CheckIcon color={colors.ink} size={14} /> : null}
      <Text style={{ color: checked ? colors.ink : colors.muted, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0 },
  row: { flexDirection: 'row', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
})
