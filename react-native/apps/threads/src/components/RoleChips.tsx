import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { Role } from '../lib/model'
import { useChrome } from '../ui/chrome'
import { CheckIcon } from './Icons'

/** Roles to pick from, ticked ones filled. */
export function RoleChips({
  roles,
  selected,
  onToggle,
}: {
  roles: Role[]
  selected: string[]
  onToggle: (id: string) => void
}) {
  const { colors } = useChrome()
  return (
    <View style={styles.wrap}>
      {roles.map((role) => {
        const on = selected.includes(role.id)
        return (
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            aria-checked={on}
            key={role.id}
            onPress={() => onToggle(role.id)}
            style={[
              styles.chip,
              {
                borderColor: on ? colors.button : colors.lineStrong,
                backgroundColor: on ? colors.button : colors.card,
              },
            ]}
          >
            {on ? <CheckIcon color={colors.buttonText} size={14} /> : null}
            <Text style={[styles.text, { color: on ? colors.buttonText : colors.ink }]}>{role.name}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  text: { fontWeight: '600' },
})
