import { useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ProfileAvatarButton, SearchButton } from '../../components/HeaderButtons'
import { NameEntry } from '../../components/NameEntry'
import { NoteView } from '../../components/NoteView'
import { Sheet } from '../../components/Sheet'
import { WorkspaceButton, WorkspaceMenu } from '../../components/WorkspaceSwitcher'
import { createWorkspace } from '../../lib/db'
import { useNotes } from '../../lib/notes'
import { useTheme } from '../../theme/ThemeProvider'

export default function NotesScreen() {
  const { colors } = useTheme()
  const { workspaces, tree, activeId, select, refresh, error: loadError } = useNotes()
  const [adding, setAdding] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [barHeight, setBarHeight] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const root = [...tree.byId.values()].find((n) => n.workspaceId === activeId && !n.parentId)

  const active = workspaces?.find((w) => w.id === activeId)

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
      <View style={styles.body}>
        <View
          onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
          style={[styles.bar, { borderColor: colors.line }]}
        >
          {active ? (
            <WorkspaceButton name={active.name} onPress={() => setChoosing((open) => !open)} open={choosing} />
          ) : null}
          <View style={styles.actions}>
            <SearchButton />
            <ProfileAvatarButton />
          </View>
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
        {choosing && workspaces ? (
          <WorkspaceMenu
            activeId={activeId}
            onClose={() => setChoosing(false)}
            onNew={() => {
              setChoosing(false)
              setAdding(true)
            }}
            onSelect={(id) => {
              select(id)
              setChoosing(false)
            }}
            top={barHeight}
            workspaces={workspaces}
          />
        ) : null}
      </View>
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
  body: { flex: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 'auto', paddingHorizontal: 12, paddingVertical: 8 },
  error: { paddingHorizontal: 16, paddingTop: 8 },
  loading: { marginTop: 32 },
})
