import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router'
import { useCallback, useLayoutEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { BookIcon, ClockIcon, HeaderIconButton, PencilIcon, PlusIcon } from '../../components/Icons'
import { ThreadHeaderActions } from '../../components/ThreadHeaderActions'
import { ThreadRow } from '../../components/ThreadRow'
import { useThreads } from '../../data/ThreadsProvider'
import { useThreadStatus } from '../../data/useThreadStatus'
import {
  loadBooks,
  loadEntries,
  type BookOption,
  type ChapterOption,
} from '../../lib/db'
import {
  directChildren,
  formatLocalDateTime,
  roleNames,
  STATUS_LABEL,
  THREAD_STATUSES,
  type LogEntry,
} from '../../lib/model'
import { formatThreadDeadlineLabel } from '../../lib/threadReminders'
import { Banner, Loading, Screen, useChrome } from '../../ui/chrome'

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, styles } = useChrome()
  const router = useRouter()
  const navigation = useNavigation()
  const { ready, roles, threads, refresh } = useThreads()
  const thread = threads.find((item) => item.id === id)

  const [entries, setEntries] = useState<LogEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  // Spinner only the first time; coming back keeps the log still while it reloads.
  const [loadedId, setLoadedId] = useState<string | null>(null)
  const loadingEntries = loadedId !== id
  const { statusError, setStatus } = useThreadStatus()
  const [books, setBooks] = useState<BookOption[]>([])
  const [chapters, setChapters] = useState<ChapterOption[]>([])

  const load = useCallback(async () => {
    if (!id) return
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
    setLoadedId(id)
  }, [id, refresh])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  const name = thread?.name

  useLayoutEffect(() => {
    navigation.setOptions({
      title: name ?? 'Thread',
      headerRight: name && id ? () => <ThreadHeaderActions id={id} /> : undefined,
    })
  }, [navigation, id, name])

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
  const parent = threads.find((item) => item.id === thread.parentId)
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
      <Banner text={statusError ?? error} />
      {parent ? (
        <Pressable
          accessibilityLabel={`Parent thread ${parent.name}`}
          accessibilityRole="link"
          hitSlop={8}
          onPress={() => router.dismissTo(`/thread/${parent.id}`)}
        >
          <Text numberOfLines={1} style={styles.muted}>
            ‹ {parent.name}
          </Text>
        </Pressable>
      ) : null}
      <View style={statusRow.row}>
        {THREAD_STATUSES.map((status) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: thread.status === status }}
            key={status}
            onPress={() => void setStatus(thread.id, status).then(load)}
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
      <View style={statusRow.actions}>
        <Pressable
          accessibilityLabel={thread.dueOn ? `Change deadline, ${deadlineDetail}` : 'Set deadline'}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/thread-deadline', params: { id: thread.id } })}
          style={[statusRow.action, { backgroundColor: colors.card, borderColor: colors.lineStrong }]}
        >
          <ClockIcon color={colors.ink} />
          {thread.dueOn ? <Text style={[statusRow.caption, { color: colors.muted }]}>{deadlineDetail}</Text> : null}
        </Pressable>
        <Pressable
          accessibilityLabel={thread.chapterId ? `Change chapter, ${chapterLabel}` : 'Connect chapter'}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/thread-chapter', params: { id: thread.id } })}
          style={[statusRow.action, { backgroundColor: colors.card, borderColor: colors.lineStrong }]}
        >
          <BookIcon color={colors.ink} />
          {thread.chapterId ? <Text style={[statusRow.caption, { color: colors.muted }]}>{chapterLabel}</Text> : null}
        </Pressable>
      </View>
      <Pressable
        accessibilityLabel={`Change roles, ${names.join(', ')}`}
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/thread-roles', params: { id: thread.id } })}
        style={statusRow.roles}
      >
        {names.map((role) => (
          <View
            key={role}
            style={[statusRow.chip, { backgroundColor: colors.selected, borderColor: colors.line }]}
          >
            <Text style={[statusRow.text, { color: colors.ink }]}>{role}</Text>
          </View>
        ))}
        <PencilIcon color={colors.muted} size={18} />
      </Pressable>
      <SectionHeader
        add="Add log entry"
        onAdd={() => router.push({ pathname: '/new-entry', params: { threadId: thread.id } })}
        title="Log"
      />
      {loadingEntries ? <Loading /> : null}
      {!loadingEntries && entries.length === 0 ? <Text style={styles.muted}>No entries yet.</Text> : null}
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
      <SectionHeader
        add="Add child thread"
        onAdd={() => router.push({ pathname: '/new-thread', params: { parentId: thread.id } })}
        title="Child threads"
      />
      {children.map((child) => (
        <ThreadRow
          key={child.id}
          onComplete={() => void setStatus(child.id, 'done')}
          onPress={() => router.push(`/thread/${child.id}`)}
          onReopen={() => void setStatus(child.id, 'doing')}
          roles={roles}
          thread={child}
        />
      ))}
    </Screen>
  )
}

function SectionHeader({ title, add, onAdd }: { title: string; add: string; onAdd: () => void }) {
  const { colors, styles } = useChrome()
  return (
    <View style={statusRow.section}>
      <Text style={styles.label}>{title}</Text>
      <HeaderIconButton label={add} onPress={onAdd}>
        <PlusIcon color={colors.ink} size={20} />
      </HeaderIconButton>
    </View>
  )
}

const statusRow = {
  section: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  roles: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
  row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  actions: { flexDirection: 'row' as const, gap: 8 },
  action: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  caption: { fontSize: 13, textAlign: 'center' as const },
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
