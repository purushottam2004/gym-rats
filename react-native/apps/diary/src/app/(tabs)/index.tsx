import { useRouter } from 'expo-router'
import { useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { NameEntry } from '../../components/NameEntry'
import { NoteView } from '../../components/NoteView'
import { Sheet } from '../../components/Sheet'
import { createWorkspace } from '../../lib/db'
import { useNotes } from '../../lib/notes'
import { useTheme } from '../../theme/ThemeProvider'

export default function NotesScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { workspaces, tree, activeId, select, refresh, error: loadError } = useNotes()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const root = [...tree.byId.values()].find((n) => n.workspaceId === activeId && !n.parentId)

  const nameEntry = (
    <NameEntry
      onSubmit={async (name) => {
        const result = await createWorkspace(name)
        if ('error' in result) {
          setError(result.error)
          return false
        }
        await refresh()
        select(result.data)
        setAdding(false)
        return true
      }}
      placeholder="New workspace name"
    />
  )

  return (
    <SafeAreaView edges={['top']} style={[styles.page, { backgroundColor: colors.page }]}>
      <View style={[styles.bar, { borderColor: colors.line }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {workspaces?.map((workspace) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: workspace.id === activeId }}
              key={workspace.id}
              onPress={() => select(workspace.id)}
              style={[styles.chip, workspace.id === activeId && { backgroundColor: colors.selected }]}
            >
              <Text style={{ color: colors.ink, fontWeight: '600' }}>{workspace.name}</Text>
            </Pressable>
          ))}
          <Pressable
            accessibilityLabel="Add workspace"
            accessibilityRole="button"
            onPress={() => setAdding(true)}
            style={styles.chip}
          >
            <Text style={{ color: colors.muted, fontSize: 18 }}>+</Text>
          </Pressable>
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={() => router.push('/search')} style={styles.chip}>
          <Text style={{ color: colors.ink, fontWeight: '600' }}>Search</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/profile')} style={styles.chip}>
          <Text style={{ color: colors.muted }}>Profile</Text>
        </Pressable>
      </View>
      {error || loadError ? (
        <Text style={[styles.error, { color: colors.danger }]}>{error ?? loadError}</Text>
      ) : null}
      {workspaces?.length === 0 ? (
        nameEntry
      ) : root ? (
        <NoteView key={root.id} noteId={root.id} />
      ) : loadError ? null : (
        <ActivityIndicator color={colors.ink} style={styles.loading} />
      )}
      {adding ? (
        <Sheet onClose={() => setAdding(false)} title="New workspace">
          {nameEntry}
        </Sheet>
      ) : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  chips: { gap: 4, paddingHorizontal: 12, paddingVertical: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  error: { paddingHorizontal: 16, paddingTop: 8 },
  loading: { marginTop: 32 },
})
