import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { confirmDelete } from '../lib/confirm'
import { createNote, deleteNote, fileUrls, loadNote } from '../lib/db'
import { addFileUrls, filePaths } from '../lib/files'
import {
  isWebLink,
  noteDocument,
  noteIdFromHref,
  unlinkedChildren,
  type Note,
  type NoteLink,
} from '../lib/model'
import { useTheme } from '../theme/ThemeProvider'
import { HtmlView } from './HtmlView'
import { NameEntry } from './NameEntry'
import { NoteEditor } from './NoteEditor'

export function NoteView({ noteId }: { noteId: string }) {
  const router = useRouter()
  const { colors } = useTheme()
  const [loaded, setLoaded] = useState<{
    note: Note
    children: NoteLink[]
    urls: Record<string, string>
  } | null>(null)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const result = await loadNote(noteId)
    if ('error' in result) {
      setError(result.error)
      return
    }
    const urls = await fileUrls(filePaths(result.data.note.html))
    setError(null)
    setLoaded({ ...result.data, urls })
  }, [noteId])

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  function open(id: string) {
    router.push({ pathname: '/note/[id]', params: { id } })
  }

  function onLink(href: string) {
    const id = noteIdFromHref(href)
    if (id) open(id)
    else if (isWebLink(href)) void Linking.openURL(href)
  }

  const current = loaded?.note.id === noteId ? loaded : null

  if (!current) {
    return (
      <View style={styles.centered}>
        {error ? (
          <Text style={{ color: colors.danger }}>{error}</Text>
        ) : (
          <ActivityIndicator color={colors.ink} />
        )}
      </View>
    )
  }

  const { note, children, urls } = current
  const listed = unlinkedChildren(note.html, children)

  if (editing) {
    return (
      <NoteEditor
        note={note}
        onDelete={
          note.parentId
            ? () =>
                confirmDelete('Delete this note and every note inside it?', () => {
                  void deleteNote(note.id).then((failed) => {
                    if (failed) {
                      setError(failed)
                      setEditing(false)
                    } else router.back()
                  })
                })
            : undefined
        }
        onDone={() => {
          void refresh().then(() => setEditing(false))
        }}
        urls={urls}
      />
    )
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.ink }]}>{note.title || 'Untitled'}</Text>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setEditing(true)}>
          <Text style={{ color: colors.muted, fontWeight: '600' }}>Edit</Text>
        </Pressable>
      </View>
      {note.html ? (
        <HtmlView
          backgroundColor={colors.page}
          document={noteDocument(addFileUrls(note.html, urls), colors)}
          onLink={onLink}
        />
      ) : null}
      <ScrollView
        style={[
          note.html ? styles.childrenBelow : styles.childrenFull,
          note.html && listed.length === 0 ? styles.hidden : null,
        ]}
      >
        {listed.map((child) => (
          <Pressable
            accessibilityRole="link"
            key={child.id}
            onPress={() => open(child.id)}
            style={[styles.child, { borderColor: colors.line }]}
          >
            <Text style={{ color: colors.ink, fontSize: 16 }}>{child.title || 'Untitled'}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <NameEntry
        onAdd={async (title) => {
          const result = await createNote(note, title)
          if ('error' in result) {
            setError(result.error)
            return false
          }
          await refresh()
          return true
        }}
        placeholder="New note inside this one"
      />
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  error: { paddingHorizontal: 16, paddingTop: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12 },
  title: { flex: 1, fontSize: 24, fontWeight: '700' },
  hidden: { display: 'none' },
  childrenBelow: { flexGrow: 0, maxHeight: '35%' },
  childrenFull: { flex: 1 },
  child: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
})
