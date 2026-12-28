import { showToast } from '@rn/ui'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import {
  ActivityIndicator,
  AppState,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { confirmDelete } from '../lib/confirm'
import {
  createNote,
  deleteNote,
  fileUrls,
  loadNote,
  moveNote,
  renameWorkspace,
  reorderNotes,
  reorderWorkspaces,
  saveNote,
  uploadImage,
} from '../lib/db'
import type { EditorMessage } from '../lib/editor'
import { addFileUrls, filePaths, removeFileUrls } from '../lib/files'
import {
  imageHtml,
  isWebLink,
  noteIdFromHref,
  noteLinkHtml,
  unlinkedChildren,
  type EditorPage,
  type Note,
  type NoteLink,
} from '../lib/model'
import { useNotes } from '../lib/notes'
import { useDiaryRoutes } from '../navigation/diaryRoutes'
import { pickImage } from '../lib/pickImage'
import { createSaver, type SaveStatus } from '../lib/saver'
import { moveStep, moveTargets } from '../lib/tree'
import { useKeyboard, type ViewHandle } from '../lib/useKeyboard'
import { useTheme } from '../theme/ThemeProvider'
import { Breadcrumbs } from './Breadcrumbs'
import { HtmlEditor } from './HtmlEditor'
import type { HtmlEditorHandle } from './HtmlEditor.types'
import { NameEntry } from './NameEntry'
import { NotePicker } from './NotePicker'
import { PageTree } from './PageTree'
import { Sheet, SheetItem } from './Sheet'
import { Toolbar } from './Toolbar'

type Loaded = {
  note: Note
  children: NoteLink[]
  urls: Record<string, string>
  /** Bumped to rebuild the page when the note changed somewhere else. */
  generation: number
}

type DocumentHandle = {
  flush: () => Promise<boolean>
  version: () => string
  hasPending: () => boolean
  drop: () => void
}

/** One note, always editable. Loads it, and reloads when you come back to it. */
export function NoteView({ noteId, focusTitle = false }: { noteId: string; focusTitle?: boolean }) {
  const { colors } = useTheme()
  const { refresh } = useNotes()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const page = useRef<DocumentHandle>(null)
  const focused = useRef(false)
  const generation = useRef(0)

  const reload = useCallback(
    async (discard = false) => {
      if (discard) page.current?.drop()
      // Send what is typed first, so the copy read back includes it.
      else await page.current?.flush()
      const before = page.current?.version()
      const result = await loadNote(noteId)
      if ('error' in result) {
        setError(result.error)
        return
      }
      const urls = await fileUrls(filePaths(result.data.note.html))
      setError(null)
      const open = page.current
      // Typing that started meanwhile wins; a save will report any clash.
      const busy = !discard && open && (open.hasPending() || open.version() !== before)
      const changed = discard || !open || result.data.note.updatedAt !== open.version()
      if (!busy && changed) {
        generation.current += 1
        setLoaded({ ...result.data, urls, generation: generation.current })
      } else {
        setLoaded((was) => (was ? { ...was, children: result.data.children } : was))
      }
    },
    [noteId],
  )

  useFocusEffect(
    useCallback(() => {
      focused.current = true
      void reload()
      void refresh()
      return () => {
        focused.current = false
        void page.current?.flush()
      }
    }, [reload, refresh]),
  )

  // Coming back to the app or the browser tab picks up edits made elsewhere.
  useEffect(() => {
    function comeBack(active: boolean) {
      if (!focused.current) return
      if (active) void reload()
      else void page.current?.flush()
    }
    if (Platform.OS === 'web') {
      const change = () => comeBack(document.visibilityState === 'visible')
      const leaving = (event: BeforeUnloadEvent) => {
        if (!page.current?.hasPending()) return
        void page.current.flush()
        event.preventDefault()
      }
      document.addEventListener('visibilitychange', change)
      window.addEventListener('beforeunload', leaving)
      return () => {
        document.removeEventListener('visibilitychange', change)
        window.removeEventListener('beforeunload', leaving)
      }
    }
    const subscription = AppState.addEventListener('change', (state) => comeBack(state === 'active'))
    return () => subscription.remove()
  }, [reload])

  if (!loaded || loaded.note.id !== noteId) {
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

  return (
    <NoteDocument
      focusTitle={focusTitle && loaded.generation === 1}
      handle={page}
      key={`${noteId}:${loaded.generation}`}
      loadError={error}
      loaded={loaded}
      reload={reload}
    />
  )
}

type SheetName = 'menu' | 'link' | 'move' | 'arrange' | 'rename' | 'pages'

function NoteDocument({
  loaded,
  focusTitle,
  handle,
  loadError,
  reload,
}: {
  loaded: Loaded
  focusTitle: boolean
  handle: Ref<DocumentHandle>
  loadError: string | null
  reload: (discard?: boolean) => Promise<void>
}) {
  const { note, children } = loaded
  const router = useRouter()
  const routes = useDiaryRoutes()
  const { colors } = useTheme()
  const { tree, workspaces, refresh, setTitle, open, select } = useNotes()
  const editor = useRef<HtmlEditorHandle>(null)
  const container = useRef<ViewHandle>(null)
  const keyboard = useKeyboard(container)

  const [status, setStatus] = useState<SaveStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [field, setField] = useState<'title' | 'body' | null>(null)
  const [sheet, setSheet] = useState<SheetName | null>(null)
  const [source, setSource] = useState(false)
  const [formats, setFormats] = useState<string[]>([])
  const [html, setHtml] = useState(note.html)
  const [title, setTitleText] = useState(note.title)
  const [urls, setUrls] = useState(loaded.urls)

  const [saver] = useState(() =>
    createSaver({
      version: note.updatedAt,
      save: (changes, version) => saveNote(note.id, changes, version),
      onStatus: setStatus,
    }),
  )
  useImperativeHandle(handle, () => saver, [saver])

  // Leaving the screen mid-edit still saves.
  useEffect(
    () => () => {
      void saver.flush()
    },
    [saver],
  )

  const listed = unlinkedChildren(html, children).map((child) => ({
    id: child.id,
    title: tree.byId.get(child.id)?.title ?? child.title,
  }))
  const listedKey = JSON.stringify(listed)

  useEffect(() => {
    editor.current?.call('diarySubpages', JSON.parse(listedKey))
  }, [listedKey])

  // Built once per visit to the visual editor; later changes are typed into it.
  function buildPage(): EditorPage {
    return {
      title,
      body: addFileUrls(html, urls),
      subpages: listed,
      canRename: note.parentId !== null,
      focusTitle,
    }
  }

  function changeHtml(next: string) {
    setHtml(next)
    saver.queue({ html: next })
  }

  function onMessage(message: EditorMessage) {
    if (message.type === 'body') changeHtml(removeFileUrls(message.html))
    else if (message.type === 'title') {
      setTitleText(message.text)
      setTitle(note.id, message.text)
      saver.queue({ title: message.text })
    } else if (message.type === 'focus') setField(message.field)
    else if (message.type === 'format') setFormats(message.active)
    else {
      const id = noteIdFromHref(message.href)
      if (id) void saver.flush().then(() => open(id))
      else if (isWebLink(message.href)) void Linking.openURL(message.href)
    }
  }

  function insert(fragment: string) {
    editor.current?.call('diaryRun', 'insertHTML', fragment)
  }

  async function addImage() {
    setError(null)
    try {
      const image = await pickImage()
      if (!image) return
      setBusy('Uploading image')
      const result = await uploadImage(image.file, image.contentType)
      if ('error' in result) setError(result.error)
      else {
        setUrls((was) => ({ ...was, [result.data.path]: result.data.url }))
        insert(imageHtml(result.data.path, result.data.url))
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    }
    setBusy(null)
  }

  async function addNote() {
    setError(null)
    await saver.flush()
    const result = await createNote(note, '')
    if ('error' in result) {
      setError(result.error)
      return
    }
    await refresh()
    router.push(routes.note(result.data, { new: '1' }))
  }

  /** A change to the tree: save, apply, then read everything back. */
  async function apply(change: () => Promise<string | null>) {
    setError(null)
    await saver.flush()
    const failed = await change()
    if (failed) setError(failed)
    await refresh()
    await reload()
  }

  function remove() {
    setSheet(null)
    confirmDelete('Delete this note and every note inside it?', () => {
      saver.drop()
      void deleteNote(note.id).then(async (failed) => {
        if (failed) {
          setError(failed)
          return
        }
        await refresh()
        if (router.canGoBack()) router.back()
        else router.dismissTo(routes.home)
        showToast({ message: 'Note deleted' })
      })
    })
  }

  const workspaceIds = workspaces?.map((w) => w.id) ?? []
  const workspaceIndex = workspaceIds.indexOf(note.workspaceId)
  const workspaceName = workspaces?.[workspaceIndex]?.name ?? note.title

  function shiftWorkspace(step: -1 | 1) {
    setSheet(null)
    void apply(() => reorderWorkspaces(moveStep(workspaceIds, workspaceIndex, step)))
  }

  const keyboardOpen = keyboard.open
  const toolbar =
    Platform.OS === 'web' ? (
      source ? null : (
        <Toolbar
          active={formats}
          formatting
          onCommand={(c) => editor.current?.call('diaryRun', c.command, c.value)}
          onImage={() => void addImage()}
          onLink={() => setSheet('link')}
        />
      )
    ) : keyboardOpen ? (
      <Toolbar
        active={formats}
        formatting={!source && field !== 'title'}
        onCommand={(c) => editor.current?.call('diaryRun', c.command, c.value)}
        onDone={() => {
          editor.current?.call('diaryBlur')
          Keyboard.dismiss()
        }}
        onImage={() => void addImage()}
        onLink={() => setSheet('link')}
      />
    ) : null

  const notice =
    error ??
    loadError ??
    (typeof status === 'object' ? `Not saved: ${status.error}` : null)

  return (
    <View ref={container} style={[styles.page, { paddingBottom: keyboard.inset }]}>
      <Breadcrumbs
        noteId={note.id}
        onMenu={() => setSheet('menu')}
        state={status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : ''}
      />
      {status === 'conflict' ? (
        <View style={styles.banner}>
          <Text style={[styles.bannerText, { color: colors.danger }]}>
            This note changed somewhere else, so your last edit is not saved.
          </Text>
          <Pressable accessibilityRole="button" onPress={() => void reload(true)}>
            <Text style={{ color: colors.ink, fontWeight: '700' }}>Load latest</Text>
          </Pressable>
        </View>
      ) : null}
      {notice ? <Text style={[styles.notice, { color: colors.danger }]}>{notice}</Text> : null}
      {busy ? <Text style={[styles.notice, { color: colors.muted }]}>{busy}</Text> : null}
      {Platform.OS === 'web' ? toolbar : null}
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
        <HtmlEditor colors={colors} onMessage={onMessage} page={buildPage()} ref={editor} />
      )}
      {Platform.OS === 'web' ? null : toolbar}
      {keyboardOpen ? null : (
        <Pressable
          accessibilityLabel="New note inside this one"
          accessibilityRole="button"
          onPress={() => void addNote()}
          style={[styles.add, { backgroundColor: colors.button }]}
        >
          <Text style={[styles.addText, { color: colors.buttonText }]}>+</Text>
        </Pressable>
      )}

      {sheet === 'menu' ? (
        <Sheet onClose={() => setSheet(null)} title={title || 'Untitled'}>
          <SheetItem label="All pages" onPress={() => setSheet('pages')} />
          {note.parentId ? <SheetItem label="Move to…" onPress={() => setSheet('move')} /> : null}
          {listed.length > 1 ? (
            <SheetItem label="Reorder notes inside" onPress={() => setSheet('arrange')} />
          ) : null}
          {!note.parentId ? (
            <SheetItem label="Rename workspace" onPress={() => setSheet('rename')} />
          ) : null}
          {!note.parentId && workspaceIndex > 0 ? (
            <SheetItem label="Move workspace left" onPress={() => shiftWorkspace(-1)} />
          ) : null}
          {!note.parentId && workspaceIndex < workspaceIds.length - 1 ? (
            <SheetItem label="Move workspace right" onPress={() => shiftWorkspace(1)} />
          ) : null}
          <SheetItem
            label={source ? 'Back to the page' : 'Edit HTML'}
            onPress={() => {
              setSource((on) => !on)
              setField(null)
              setSheet(null)
            }}
          />
          {note.parentId ? <SheetItem danger label="Delete note" onPress={remove} /> : null}
        </Sheet>
      ) : null}
      {sheet === 'pages' ? (
        <Sheet onClose={() => setSheet(null)} title="All pages">
          <ScrollView style={styles.pages}>
            <PageTree
              onOpen={(id) => {
                setSheet(null)
                void saver.flush().then(() => open(id))
              }}
            />
          </ScrollView>
        </Sheet>
      ) : null}
      {sheet === 'link' ? (
        <NotePicker
          notes={[...tree.byId.values()].filter((n) => n.id !== note.id)}
          onClose={() => setSheet(null)}
          onPick={(picked) => {
            setSheet(null)
            insert(noteLinkHtml(picked))
          }}
          title="Link to a note"
        />
      ) : null}
      {sheet === 'move' ? (
        <NotePicker
          notes={moveTargets(tree, note.id)}
          onClose={() => setSheet(null)}
          onPick={(target) => {
            setSheet(null)
            void apply(() => moveNote(note.id, target.id)).then(() => select(target.workspaceId))
          }}
          title="Move inside…"
        />
      ) : null}
      {sheet === 'arrange' ? (
        <Sheet onClose={() => setSheet(null)} title="Reorder notes inside">
          {listed.map((child, index) => (
            <View key={child.id} style={[styles.arrange, { borderColor: colors.line }]}>
              <Text numberOfLines={1} style={[styles.arrangeName, { color: colors.ink }]}>
                {child.title || 'Untitled'}
              </Text>
              {([-1, 1] as const).map((step) => (
                <Pressable
                  accessibilityLabel={`Move ${child.title || 'Untitled'} ${step < 0 ? 'up' : 'down'}`}
                  accessibilityRole="button"
                  hitSlop={6}
                  key={step}
                  onPress={() => {
                    // Children linked in the body keep their places in the full order.
                    const all = children.map((c) => c.id)
                    const shown = moveStep(listed.map((c) => c.id), index, step)
                    let next = 0
                    const ids = all.map((id) =>
                      listed.some((c) => c.id === id) ? (shown[next++] as string) : id,
                    )
                    void apply(() => reorderNotes(note.id, ids))
                  }}
                  style={styles.arrow}
                >
                  <Text style={{ color: colors.ink, fontSize: 18 }}>{step < 0 ? '↑' : '↓'}</Text>
                </Pressable>
              ))}
            </View>
          ))}
        </Sheet>
      ) : null}
      {sheet === 'rename' ? (
        <Sheet onClose={() => setSheet(null)} title="Rename workspace">
          <NameEntry
            action="Save"
            initial={workspaceName}
            onSubmit={async (name) => {
              setSheet(null)
              await apply(() => renameWorkspace(note.workspaceId, name))
              return true
            }}
            placeholder="Workspace name"
          />
        </Sheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  pages: { flexGrow: 0, flexShrink: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  bannerText: { flex: 1 },
  notice: { paddingHorizontal: 16, paddingBottom: 4, fontSize: 13 },
  source: {
    flex: 1,
    padding: 16,
    fontSize: 14,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  add: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
  },
  addText: { fontSize: 28, lineHeight: 32 },
  arrange: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  arrangeName: { flex: 1, fontSize: 16 },
  arrow: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
})
