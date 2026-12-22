import 'expo-sqlite/localStorage/install'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { NameEntry } from '../../components/NameEntry'
import { NoteView } from '../../components/NoteView'
import { createWorkspace, listWorkspaces, rootNoteId } from '../../lib/db'
import type { Workspace } from '../../lib/model'
import { useTheme } from '../../theme/ThemeProvider'

const LAST_WORKSPACE_KEY = 'diary-workspace'

export default function NotesScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null)
  const [selected, setSelected] = useState<string | null>(() => localStorage.getItem(LAST_WORKSPACE_KEY))
  const [root, setRoot] = useState<{ workspaceId: string; noteId: string } | null>(null)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const result = await listWorkspaces()
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    setWorkspaces(result.data)
  }, [])

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  const active = workspaces?.find((w) => w.id === selected) ?? workspaces?.[0] ?? null
  const activeId = active?.id ?? null

  useEffect(() => {
    if (!activeId) return
    localStorage.setItem(LAST_WORKSPACE_KEY, activeId)
    let stale = false
    void rootNoteId(activeId).then((result) => {
      if (stale) return
      if ('error' in result) setError(result.error)
      else setRoot({ workspaceId: activeId, noteId: result.data })
    })
    return () => {
      stale = true
    }
  }, [activeId])

  const showAdd = adding || workspaces?.length === 0

  return (
    <SafeAreaView edges={['top']} style={[styles.page, { backgroundColor: colors.page }]}>
      <View style={[styles.bar, { borderColor: colors.line }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {workspaces?.map((workspace) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: workspace.id === activeId }}
              key={workspace.id}
              onPress={() => setSelected(workspace.id)}
              style={[styles.chip, workspace.id === activeId && { backgroundColor: colors.selected }]}
            >
              <Text style={{ color: colors.ink, fontWeight: '600' }}>{workspace.name}</Text>
            </Pressable>
          ))}
          <Pressable
            accessibilityLabel="Add workspace"
            accessibilityRole="button"
            onPress={() => setAdding((open) => !open)}
            style={styles.chip}
          >
            <Text style={{ color: colors.muted, fontSize: 18 }}>+</Text>
          </Pressable>
        </ScrollView>
        <Pressable accessibilityRole="button" onPress={() => router.push('/profile')} style={styles.chip}>
          <Text style={{ color: colors.muted }}>Profile</Text>
        </Pressable>
      </View>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      {showAdd ? (
        <NameEntry
          onAdd={async (name) => {
            const result = await createWorkspace(name)
            if ('error' in result) {
              setError(result.error)
              return false
            }
            setSelected(result.data)
            setAdding(false)
            await refresh()
            return true
          }}
          placeholder="New workspace name"
        />
      ) : null}
      {root && root.workspaceId === activeId ? <NoteView key={root.noteId} noteId={root.noteId} /> : null}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  chips: { gap: 4, paddingHorizontal: 12, paddingVertical: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999 },
  error: { paddingHorizontal: 16, paddingTop: 8 },
})
