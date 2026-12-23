import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNotes } from '../lib/notes'
import { pathTo } from '../lib/tree'
import { useTheme } from '../theme/ThemeProvider'

/** Where this note sits, with each step up one tap away, and the note's menu. */
export function Breadcrumbs({
  noteId,
  state,
  onMenu,
}: {
  noteId: string
  /** "Saving…" or "Saved", once there is something to say. */
  state: string
  onMenu: () => void
}) {
  const { colors } = useTheme()
  const { tree, workspaces, open } = useNotes()
  const ancestors = pathTo(tree, noteId).slice(0, -1)

  return (
    <View style={styles.row}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroll}>
        {ancestors.map((note, index) => (
          <View key={note.id} style={styles.step}>
            {index > 0 ? <Text style={{ color: colors.muted }}> / </Text> : null}
            <Pressable accessibilityRole="link" hitSlop={8} onPress={() => open(note.id, 'back-to')}>
              <Text numberOfLines={1} style={[styles.name, { color: colors.muted }]}>
                {note.parentId
                  ? note.title || 'Untitled'
                  : (workspaces?.find((w) => w.id === note.workspaceId)?.name ?? note.title)}
              </Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      {state ? <Text style={[styles.state, { color: colors.muted }]}>{state}</Text> : null}
      <Pressable accessibilityLabel="Note menu" accessibilityRole="button" hitSlop={10} onPress={onMenu}>
        <Text style={[styles.menu, { color: colors.ink }]}>•••</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 6 },
  scroll: { flex: 1 },
  step: { flexDirection: 'row', alignItems: 'center' },
  name: { maxWidth: 160, fontSize: 13 },
  state: { fontSize: 12 },
  menu: { fontSize: 14, fontWeight: '700', letterSpacing: 1 },
})
