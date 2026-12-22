import { useEffect, useRef, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { saveNote } from '../lib/db'
import { TOOLBAR } from '../lib/editor'
import { addFileUrls, removeFileUrls } from '../lib/files'
import type { Note } from '../lib/model'
import { useTheme } from '../theme/ThemeProvider'
import { HtmlEditor } from './HtmlEditor'
import type { HtmlEditorHandle } from './HtmlEditor.types'

const SAVE_DELAY_MS = 800

function ToolButton({
  label,
  name,
  onPress,
  danger,
}: {
  label: string
  name: string
  onPress: () => void
  danger?: boolean
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityLabel={name}
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.button, { borderColor: colors.line, backgroundColor: colors.card }]}
    >
      <Text style={{ color: danger ? colors.danger : colors.ink, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  )
}

/**
 * Edits one note and saves as you go. "HTML" switches to the source, for
 * anything the toolbar can't do.
 */
export function NoteEditor({
  note,
  urls,
  onDone,
  onDelete,
}: {
  note: Note
  urls: Record<string, string>
  onDone: () => void
  onDelete?: () => void
}) {
  const { colors } = useTheme()
  const editor = useRef<HtmlEditorHandle>(null)
  const [title, setTitle] = useState(note.title)
  const [html, setHtml] = useState(note.html)
  const [source, setSource] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const pending = useRef<{ title?: string; html?: string }>({})
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  async function flush(): Promise<boolean> {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    const changes = pending.current
    if (Object.keys(changes).length === 0) return true
    pending.current = {}
    setStatus('Saving')
    const failed = await saveNote(note.id, changes)
    if (failed) {
      // Keep the change, so the next edit or Done sends it again.
      pending.current = { ...changes, ...pending.current }
      setStatus(`Not saved: ${failed}`)
      return false
    }
    setStatus('Saved')
    return true
  }

  function queue(change: { title?: string; html?: string }) {
    pending.current = { ...pending.current, ...change }
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS)
  }

  function changeHtml(next: string) {
    setHtml(next)
    queue({ html: next })
  }

  // Leaving the screen mid-edit still saves.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
      if (Object.keys(pending.current).length > 0) void saveNote(note.id, pending.current)
    },
    [note.id],
  )

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.page}>
      <View style={styles.header}>
        <TextInput
          // A root note is named after its workspace.
          editable={note.parentId !== null}
          onChangeText={(next) => {
            setTitle(next)
            queue({ title: next })
          }}
          placeholder="Untitled"
          placeholderTextColor={colors.muted}
          style={[styles.title, { color: colors.ink }]}
          value={title}
        />
        <ToolButton
          label="Done"
          name="Done editing"
          onPress={() => {
            void flush().then((saved) => {
              if (saved) onDone()
            })
          }}
        />
      </View>
      {status ? <Text style={[styles.status, { color: colors.muted }]}>{status}</Text> : null}
      <ScrollView
        contentContainerStyle={styles.tools}
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        style={styles.toolbar}
      >
        <ToolButton
          label={source ? 'Visual' : 'HTML'}
          name={source ? 'Visual editor' : 'HTML source'}
          onPress={() => setSource((on) => !on)}
        />
        {source
          ? null
          : TOOLBAR.map((tool) => (
              <ToolButton
                key={tool.name}
                label={tool.label}
                name={tool.name}
                onPress={() => editor.current?.run(tool.command, tool.value)}
              />
            ))}
        {onDelete ? (
          <ToolButton
            danger
            label="Delete"
            name="Delete note"
            onPress={() => {
              if (timer.current) clearTimeout(timer.current)
              pending.current = {}
              onDelete()
            }}
          />
        ) : null}
      </ScrollView>
      {source ? (
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          multiline
          onChangeText={changeHtml}
          style={[styles.source, { color: colors.ink, backgroundColor: colors.card }]}
          textAlignVertical="top"
          value={html}
        />
      ) : (
        <HtmlEditor
          colors={colors}
          initialBody={addFileUrls(html, urls)}
          onChange={(body) => changeHtml(removeFileUrls(body))}
          ref={editor}
        />
      )}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  title: { flex: 1, fontSize: 22, fontWeight: '700', minHeight: 40 },
  status: { paddingHorizontal: 16, fontSize: 12 },
  toolbar: { flexGrow: 0 },
  tools: { gap: 6, paddingHorizontal: 16, paddingVertical: 8 },
  button: {
    minWidth: 40,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  source: {
    flex: 1,
    padding: 16,
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
})
