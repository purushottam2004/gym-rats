import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { RatioProgressFill } from '../components/RatioProgressFill'
import { useThreads } from '../data/ThreadsProvider'
import { confirmDelete } from '../lib/confirm'
import { loadBooks, setThreadChapter, type BookOption, type ChapterOption } from '../lib/db'
import { Banner, Loading, Screen, SecondaryButton, useChrome } from '../ui/chrome'

export default function ThreadChapterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors, styles } = useChrome()
  const router = useRouter()
  const { threads, refresh } = useThreads()
  const thread = threads.find((item) => item.id === id)
  const [books, setBooks] = useState<BookOption[]>([])
  const [chapters, setChapters] = useState<ChapterOption[]>([])
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)
  const [openBookIds, setOpenBookIds] = useState<string[]>([])

  useEffect(() => {
    void loadBooks().then((result) => {
      if ('error' in result) setError(result.error)
      else {
        setBooks(result.books)
        setChapters(result.chapters)
      }
      setReady(true)
    })
  }, [])

  async function choose(chapterId: string) {
    if (!id || saving) return
    setSaving(true)
    const message = await setThreadChapter(id, chapterId)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  async function remove() {
    if (!id || saving) return
    const ok = await confirmDelete('Remove chapter', 'Disconnect this book chapter from the thread?', 'Remove')
    if (!ok) return
    setSaving(true)
    const message = await setThreadChapter(id, null)
    setSaving(false)
    if (message) {
      setError(message)
      return
    }
    await refresh()
    router.back()
  }

  return (
    <Screen>
      <Banner text={error ?? (thread ? null : 'Thread not found')} />
      {ready ? null : <Loading />}
      {ready ? (
        <View style={bookStyles.card}>
          {books.length === 0 ? (
            <View style={bookStyles.row}>
              <Text style={styles.muted}>No books yet. Add them in Echo.</Text>
            </View>
          ) : (
            books.map((book, index) => {
              const items = chapters.filter((chapter) => chapter.bookId === book.id)
              const doneCount = items.filter((chapter) => chapter.completedAt != null).length
              const ratio = items.length > 0 ? doneCount / items.length : 0
              const open = openBookIds.includes(book.id)
              return (
                <View key={book.id}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    onPress={() =>
                      setOpenBookIds((current) =>
                        current.includes(book.id)
                          ? current.filter((bookId) => bookId !== book.id)
                          : [...current, book.id],
                      )
                    }
                    style={[
                      bookStyles.row,
                      index === 0 && bookStyles.rowFirst,
                      {
                        backgroundColor: colors.card,
                        borderTopColor: colors.line,
                        borderLeftWidth: ratio > 0 ? 3 : 0,
                        borderLeftColor: ratio > 0 ? colors.completeBorder : 'transparent',
                      },
                    ]}
                  >
                    <RatioProgressFill color={colors.completeBg} ratio={ratio} />
                    <View style={bookStyles.main}>
                      <Text style={[bookStyles.title, { color: colors.ink }]}>{book.title}</Text>
                      {book.author ? <Text style={styles.muted}>{book.author}</Text> : null}
                    </View>
                    <Text style={[bookStyles.chevron, { color: colors.muted }]}>{open ? '▾' : '▸'}</Text>
                  </Pressable>
                  {open && items.length === 0 ? (
                    <View style={bookStyles.row}>
                      <Text style={styles.muted}>No chapters</Text>
                    </View>
                  ) : null}
                  {open
                    ? items.map((chapter) => {
                        const selected = thread?.chapterId === chapter.id
                        const done = chapter.completedAt != null
                        return (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            key={chapter.id}
                            onPress={() => void choose(chapter.id)}
                            style={[
                              bookStyles.row,
                              {
                                backgroundColor: colors.card,
                                borderTopColor: colors.line,
                                borderLeftWidth: done ? 3 : 0,
                                borderLeftColor: done ? colors.completeBorder : 'transparent',
                              },
                            ]}
                          >
                            {done ? <RatioProgressFill color={colors.completeBg} ratio={1} /> : null}
                            <Text
                              style={[
                                bookStyles.chapter,
                                { color: done ? colors.completeText : colors.ink },
                                selected && bookStyles.selected,
                              ]}
                            >
                              {selected ? '✓ ' : ''}
                              {chapter.title}
                            </Text>
                          </Pressable>
                        )
                      })
                    : null}
                </View>
              )
            })
          )}
        </View>
      ) : null}
      {thread?.chapterId ? (
        <SecondaryButton danger label="Remove chapter" onPress={() => void remove()} />
      ) : null}
    </Screen>
  )
}

const bookStyles = StyleSheet.create({
  card: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: 'transparent',
    overflow: 'hidden',
    position: 'relative',
  },
  rowFirst: { borderTopWidth: 0 },
  main: { flex: 1, zIndex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '600', zIndex: 1 },
  chevron: { fontSize: 16, zIndex: 1 },
  chapter: { flex: 1, fontSize: 17, fontWeight: '500', zIndex: 1 },
  selected: { fontWeight: '700' },
})
