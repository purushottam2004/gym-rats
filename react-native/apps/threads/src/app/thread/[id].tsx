import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback, useLayoutEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { ThreadRow } from '../../components/ThreadRow'
import { useThreads } from '../../data/ThreadsProvider'
import { confirmDelete } from '../../lib/confirm'
import {
  deleteThread,
  loadBooks,
  loadEntries,
  setThreadChapter,
  setThreadStatus,
  type BookOption,
  type ChapterOption,
} from '../../lib/db'
import {
  directChildren,
  formatLocalDateTime,
  hasChildren,
  roleNames,
  STATUS_LABEL,
  THREAD_STATUSES,
  type LogEntry,
  type ThreadStatus,
} from '../../lib/model'
import { formatThreadDeadlineLabel } from '../../lib/threadReminders'
import { Banner, Loading, PrimaryButton, Screen, SecondaryButton, useChrome } from '../../ui/chrome'

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, styles } = useChrome()
  const router = useRouter()
  const navigation = useNavigation()
  const { ready, roles, threads, refresh } = useThreads()
  const thread = threads.find((item) => item.id === id)

  useLayoutEffect(() => {
    navigation.setOptions({ title: thread?.name ?? 'Thread' })
  }, [navigation, thread?.name])
  const [entries, setEntries] = useState<LogEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loadingEntries, setLoadingEntries] = useState(true)
  const [books, setBooks] = useState<BookOption[]>([])
  const [chapters, setChapters] = useState<ChapterOption[]>([])

  const load = useCallback(async () => {
    if (!id) return
    setLoadingEntries(true)
    await refresh()
    const [result, catalog] = await Promise.all([loadEntries(id), loadBooks()])
    if ('error' in result) setError(result.error)
    else {
      setError(null)
      setEntries(result.entries)
    }
    if (!('error' in catalog)) {
      setBooks(catalog.books)
      setChapters(catalog.chapters)
    }
    setLoadingEntries(false)
  }, [id, refresh])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function clearChapter() {
    if (!id) return
    const ok = await confirmDelete(
      'Remove chapter',
      'Disconnect this book chapter from the thread?',
      'Remove',
    )
    if (!ok) return
    const message = await setThreadChapter(id, null)
    if (message) {
      setError(message)
      return
    }
    await load()
  }

  async function changeStatus(status: ThreadStatus) {
    if (!id || thread?.status === status) return
    setError(await setThreadStatus(id, status))
    await load()
  }

  async function remove() {
    if (!id || !thread) return
    if (hasChildren(threads, id)) {
      setError('This thread has children')
      return
    }
    const ok = await confirmDelete('Delete thread', `Delete ${thread.name}?`)
    if (!ok) return
    const message = await deleteThread(id)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  if (!ready) {
    return (
      <Screen>
        <Loading />
      </Screen>
    )
  }

  if (!thread) {
    return (
      <Screen>
        <Banner text={error ?? 'Thread not found'} />
      </Screen>
    )
  }

  const children = directChildren(threads, thread.id)
  const names = roleNames(roles, thread.roleIds)
  const chapter = chapters.find((item) => item.id === thread.chapterId)
  const book = books.find((item) => item.id === chapter?.bookId)
  const chapterLabel = chapter
    ? `${book?.title ?? 'Book'} · ${chapter.title}`
    : thread.chapterId
      ? 'Chapter unavailable'
      : 'No chapter'
  const deadlineLabel = formatThreadDeadlineLabel(thread.dueOn, thread.dueTime)
  const deadlineDetail = thread.dueOn
    ? `${deadlineLabel}${thread.remindEnabled ? ' · Notify on' : ' · Notify off'}${
        thread.remindEnabled && thread.remindEveryMinutes != null
          ? ` · every ${thread.remindEveryMinutes}m`
          : ''
      }`
    : deadlineLabel

  return (
    <Screen>
      <Banner text={error} />
      <View style={statusRow.row}>
        {THREAD_STATUSES.map((status) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: thread.status === status }}
            key={status}
            onPress={() => void changeStatus(status)}
            style={[
              statusRow.item,
              {
                backgroundColor: thread.status === status ? colors.button : colors.card,
                borderColor: thread.status === status ? colors.button : colors.lineStrong,
              },
            ]}
          >
            <Text style={[statusRow.text, { color: thread.status === status ? colors.buttonText : colors.ink }]}>
              {STATUS_LABEL[status]}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.muted}>{formatLocalDateTime(thread.touchedAt)}</Text>
      <Text style={styles.label}>Deadline</Text>
      <Text style={styles.muted}>{deadlineDetail}</Text>
      <SecondaryButton
        label={thread.dueOn ? 'Change deadline' : 'Set deadline'}
        onPress={() => router.push({ pathname: '/thread-deadline', params: { id: thread.id } })}
      />
      <Text style={styles.label}>Book chapter</Text>
      <Text style={styles.muted}>{chapterLabel}</Text>
      {thread.chapterId ? (
        <View style={statusRow.actions}>
          <View style={statusRow.action}>
            <SecondaryButton
              label="Change chapter"
              onPress={() => router.push({ pathname: '/thread-chapter', params: { id: thread.id } })}
            />
          </View>
          <View style={statusRow.action}>
            <SecondaryButton danger label="Remove" onPress={() => void clearChapter()} />
          </View>
        </View>
      ) : (
        <SecondaryButton
          label="Connect chapter"
          onPress={() => router.push({ pathname: '/thread-chapter', params: { id: thread.id } })}
        />
      )}
      <Text style={styles.label}>Log</Text>
      {loadingEntries ? <Loading /> : null}
      {entries.map((entry) => (
        <Pressable
          accessibilityRole="button"
          key={entry.id}
          onPress={() =>
            router.push({ pathname: '/edit-entry', params: { id: entry.id, threadId: thread.id } })
          }
          style={styles.card}
        >
          <Text style={[statusRow.body, { color: colors.ink }]}>{entry.body}</Text>
          <Text style={styles.muted}>{formatLocalDateTime(entry.savedAt)}</Text>
        </Pressable>
      ))}
      <PrimaryButton
        label="Add log entry"
        onPress={() => router.push({ pathname: '/new-entry', params: { threadId: thread.id } })}
      />
      <Text style={styles.label}>Roles</Text>
      <Text style={styles.muted}>{names.join(', ')}</Text>
      <SecondaryButton
        label="Change roles"
        onPress={() => router.push({ pathname: '/thread-roles', params: { id: thread.id } })}
      />
      <SecondaryButton
        label="Rename"
        onPress={() => router.push({ pathname: '/rename-thread', params: { id: thread.id } })}
      />
      <Text style={styles.label}>Child threads</Text>
      {children.map((child) => (
        <ThreadRow
          key={child.id}
          onPress={() => router.push(`/thread/${child.id}`)}
          roles={roles}
          thread={child}
        />
      ))}
      <PrimaryButton
        label="Add child"
        onPress={() => router.push({ pathname: '/new-thread', params: { parentId: thread.id } })}
      />
      {hasChildren(threads, thread.id) ? null : (
        <SecondaryButton danger label="Delete thread" onPress={() => void remove()} />
      )}
    </Screen>
  )
}

const statusRow = {
  row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  actions: { flexDirection: 'row' as const, gap: 8 },
  action: { flex: 1 },
  item: {
    borderWidth: 1,
    borderColor: '#d6d3d1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  text: { fontWeight: '600' as const },
  body: { fontSize: 16 },
}
