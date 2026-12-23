import { useRef, useState, type ComponentRef } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import type { Role } from '../lib/model'
import { useChrome } from '../ui/chrome'
import { CheckIcon } from './Icons'

const MENU_WIDTH = 240

/** The roles to list threads for, ticked in a dropdown. */
export function RoleDropdown({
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
  const { colors } = useChrome()
  const window = useWindowDimensions()
  const anchor = useRef<ComponentRef<typeof View>>(null)
  const [menu, setMenu] = useState<{ top: number; left: number } | null>(null)
  const chosen = roles.filter((role) => ticked.has(role.id))
  const all = roles.length > 0 && chosen.length === roles.length
  const label = all
    ? 'All roles'
    : chosen.length === 0
      ? 'No roles'
      : chosen.length === 1
        ? chosen[0].name
        : `${chosen.length} roles`

  function open() {
    anchor.current?.measureInWindow((x, y, _width, height) => {
      setMenu({ top: y + height + 6, left: Math.max(8, Math.min(x, window.width - MENU_WIDTH - 8)) })
    })
  }

  return (
    <View collapsable={false} ref={anchor} style={styles.anchor}>
      <Pressable
        accessibilityLabel={`Roles: ${label}`}
        accessibilityRole="button"
        accessibilityState={{ expanded: menu != null }}
        onPress={open}
        style={[styles.button, { borderColor: colors.lineStrong, backgroundColor: colors.card }]}
      >
        <Text numberOfLines={1} style={[styles.label, { color: colors.ink }]}>
          {label}
        </Text>
        <Text style={{ color: colors.ink }}>▾</Text>
      </Pressable>
      <Modal animationType="fade" onRequestClose={() => setMenu(null)} transparent visible={menu != null}>
        <Pressable accessibilityLabel="Close roles" onPress={() => setMenu(null)} style={StyleSheet.absoluteFill} />
        {menu ? (
          <View
            style={[
              styles.menu,
              {
                top: menu.top,
                left: menu.left,
                maxHeight: window.height - menu.top - 24,
                borderColor: colors.lineStrong,
                backgroundColor: colors.card,
              },
            ]}
          >
            <ScrollView>
              <Option checked={all} label="All" onPress={onToggleAll} />
              {roles.map((role) => (
                <Option
                  checked={ticked.has(role.id)}
                  key={role.id}
                  label={role.id === primaryId ? `${role.name} ★` : role.name}
                  onPress={() => onToggle(role.id)}
                />
              ))}
            </ScrollView>
          </View>
        ) : null}
      </Modal>
    </View>
  )
}

function Option({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  const { colors } = useChrome()
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={onPress}
      style={[styles.option, checked && { backgroundColor: colors.selected }]}
    >
      <View style={styles.tick}>{checked ? <CheckIcon color={colors.ink} size={16} /> : null}</View>
      <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  anchor: { flexShrink: 1 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  label: { flexShrink: 1, fontWeight: '600' },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
  },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 12 },
  tick: { width: 18, alignItems: 'center' },
})
