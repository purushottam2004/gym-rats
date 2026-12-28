import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import type { Workspace } from '../lib/model'
import { useTheme } from '../theme/ThemeProvider'

/** The current workspace; tapping it opens the list. */
export function WorkspaceButton({
  name,
  open,
  onPress,
}: {
  name: string
  open: boolean
  onPress: () => void
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityLabel={`Workspace: ${name}`}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={[styles.button, { backgroundColor: colors.selected }]}
    >
      <Text numberOfLines={1} style={[styles.name, { color: colors.ink }]}>
        {name}
      </Text>
      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
        <Path
          d={open ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'}
          stroke={colors.ink}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  )
}

/**
 * The list under the button. It covers the rest of its parent, so a tap outside
 * closes it. `top` is where the header bar ends.
 */
export function WorkspaceMenu({
  top,
  workspaces,
  activeId,
  onSelect,
  onNew,
  onClose,
}: {
  top: number
  workspaces: Workspace[]
  activeId: string | null
  onSelect: (id: string) => void
  onNew: () => void
  onClose: () => void
}) {
  const { colors } = useTheme()
  return (
    <View style={[styles.cover, { top }]}>
      <Pressable accessibilityLabel="Close workspace list" onPress={onClose} style={StyleSheet.absoluteFill} />
      <View style={[styles.menu, { backgroundColor: colors.card, borderColor: colors.lineStrong }]}>
        <ScrollView keyboardShouldPersistTaps="handled">
          {workspaces.map((workspace) => (
            <Pressable
              accessibilityRole="menuitem"
              accessibilityState={{ selected: workspace.id === activeId }}
              key={workspace.id}
              onPress={() => onSelect(workspace.id)}
              style={[styles.item, workspace.id === activeId && { backgroundColor: colors.selected }]}
            >
              <Text numberOfLines={1} style={[styles.itemName, { color: colors.ink }]}>
                {workspace.name}
              </Text>
              {workspace.id === activeId ? <Text style={{ color: colors.ink }}>✓</Text> : null}
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="menuitem"
            onPress={onNew}
            style={[styles.item, styles.newItem, { borderColor: colors.line }]}
          >
            <Text style={{ color: colors.muted, fontSize: 16 }}>+ New workspace</Text>
          </Pressable>
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  button: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 12,
    marginVertical: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  name: { flexShrink: 1, fontWeight: '600' },
  cover: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 10, elevation: 10 },
  menu: {
    position: 'absolute',
    top: 4,
    left: 12,
    width: 240,
    maxHeight: 320,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 4px 16px rgba(0,0,0,0.25)',
  },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  itemName: { flex: 1, fontSize: 16 },
  newItem: { borderTopWidth: StyleSheet.hairlineWidth },
})
