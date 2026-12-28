import { useState } from 'react'
import { FlatList, Pressable, StyleSheet, Text, TextInput } from 'react-native'
import { useNotes } from '../lib/notes'
import { pathTo, type IndexedNote } from '../lib/tree'
import { useTheme } from '../theme/ThemeProvider'
import { Sheet } from './Sheet'

/** "Workspace / Parent / Parent": where a note sits. */
export function useNotePath() {
  const { tree, workspaces } = useNotes()
  return (id: string) =>
    pathTo(tree, id)
      .slice(0, -1)
      .map((note) =>
        note.parentId
          ? note.title || 'Untitled'
          : (workspaces?.find((w) => w.id === note.workspaceId)?.name ?? note.title),
      )
      .join(' / ')
}

export function NotePicker({
  title,
  notes,
  onPick,
  onClose,
}: {
  title: string
  notes: IndexedNote[]
  onPick: (note: IndexedNote) => void
  onClose: () => void
}) {
  const { colors } = useTheme()
  const path = useNotePath()
  const [query, setQuery] = useState('')
  const wanted = query.trim().toLowerCase()
  const matches = wanted ? notes.filter((n) => n.title.toLowerCase().includes(wanted)) : notes

  return (
    <Sheet onClose={onClose} title={title}>
      <TextInput
        autoCorrect={false}
        autoFocus
        onChangeText={setQuery}
        placeholder="Find a note"
        placeholderTextColor={colors.muted}
        style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.card }]}
        value={query}
      />
      <FlatList
        data={matches}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(note) => note.id}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => onPick(item)}
            style={[styles.row, { borderColor: colors.line }]}
          >
            <Text style={{ color: colors.ink, fontSize: 16 }}>{item.title || 'Untitled'}</Text>
            {path(item.id) ? (
              <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>
                {path(item.id)}
              </Text>
            ) : null}
          </Pressable>
        )}
        style={styles.list}
      />
    </Sheet>
  )
}

const styles = StyleSheet.create({
  input: { marginHorizontal: 16, marginBottom: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 42, fontSize: 16 },
  list: { flexGrow: 0 },
  row: { paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
})
