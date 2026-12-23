import { usePathname } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNotes } from '../lib/notes'
import { pathTo, type IndexedNote } from '../lib/tree'
import { useTheme } from '../theme/ThemeProvider'

/** The page tree, shown beside the note on a wide browser window. */
export function Sidebar() {
  const { colors } = useTheme()
  const { workspaces, tree, activeId, open } = useNotes()
  const pathname = usePathname()
  const [toggled, setToggled] = useState<Record<string, boolean>>({})

  const roots = [...tree.byId.values()].filter((n) => !n.parentId)
  const noteInPath = pathname.startsWith('/note/') ? pathname.slice('/note/'.length) : null
  const activeRoot = roots.find((n) => n.workspaceId === activeId)
  const current = noteInPath ?? (pathname === '/' ? (activeRoot?.id ?? null) : null)
  // The way down to the open note starts expanded.
  const onPath = new Set(current ? pathTo(tree, current).map((n) => n.id) : [])

  function rows(note: IndexedNote, depth: number, label: string) {
    const children = tree.childrenOf.get(note.id) ?? []
    const isRoot = !note.parentId
    const expanded = toggled[note.id] ?? (isRoot || onPath.has(note.id))
    return (
      <View key={note.id}>
        <View
          style={[
            styles.row,
            { paddingLeft: 6 + depth * 14 },
            current === note.id && { backgroundColor: colors.selected },
          ]}
        >
          <Pressable
            accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${label}`}
            accessibilityRole="button"
            disabled={children.length === 0}
            onPress={() => setToggled((was) => ({ ...was, [note.id]: !expanded }))}
            style={styles.toggle}
          >
            <Text style={{ color: colors.muted, opacity: children.length ? 1 : 0 }}>
              {expanded ? '▾' : '▸'}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => open(note.id)} style={styles.name}>
            <Text
              numberOfLines={1}
              style={{ color: colors.ink, fontWeight: isRoot ? '700' : '400' }}
            >
              {label}
            </Text>
          </Pressable>
        </View>
        {expanded
          ? children.map((child) => rows(child, depth + 1, child.title || 'Untitled'))
          : null}
      </View>
    )
  }

  return (
    <View style={[styles.sidebar, { borderColor: colors.line, backgroundColor: colors.card }]}>
      <ScrollView contentContainerStyle={styles.tree}>
        {workspaces?.map((workspace) => {
          const root = roots.find((n) => n.workspaceId === workspace.id)
          return root ? rows(root, 0, workspace.name) : null
        })}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sidebar: { width: 260, borderRightWidth: StyleSheet.hairlineWidth },
  tree: { paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  toggle: { width: 20, paddingVertical: 6, alignItems: 'center' },
  name: { flex: 1, paddingVertical: 6 },
})
