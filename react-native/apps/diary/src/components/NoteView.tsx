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
import { createNote, loadNote } from '../lib/db'
import { isWebLink, noteDocument, noteIdFromHref, type Note, type NoteLink } from '../lib/model'
import { useTheme } from '../theme/ThemeProvider'
import { HtmlView } from './HtmlView'
import { NameEntry } from './NameEntry'

export function NoteView({ noteId }: { noteId: string }) {
  const router = useRouter()
  const { colors } = useTheme()
  const [loaded, setLoaded] = useState<{ note: Note; children: NoteLink[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    const result = await loadNote(noteId)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setError(null)
    setLoaded(result.data)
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

  const { note, children } = current

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      <Text style={[styles.title, { color: colors.ink }]}>{note.title || 'Untitled'}</Text>
      {note.html ? (
        <HtmlView
          backgroundColor={colors.page}
          document={noteDocument(note.html, colors)}
          onLink={onLink}
        />
      ) : null}
      <ScrollView style={note.html ? styles.childrenBelow : styles.childrenFull}>
        {children.map((child) => (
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
  title: { fontSize: 24, fontWeight: '700', paddingHorizontal: 16, paddingTop: 12 },
  childrenBelow: { flexGrow: 0, maxHeight: '35%' },
  childrenFull: { flex: 1 },
  child: { paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
})
