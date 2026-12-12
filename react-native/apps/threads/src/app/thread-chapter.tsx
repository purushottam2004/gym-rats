import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useThreads } from '../data/ThreadsProvider'
import { loadBooks, setThreadChapter, type BookOption, type ChapterOption } from '../lib/db'
import { Banner, Loading, Screen, styles } from '../ui/chrome'

export default function ThreadChapterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { threads, refresh } = useThreads()
  const thread = threads.find((item) => item.id === id)
  const [books, setBooks] = useState<BookOption[]>([])
  const [chapters, setChapters] = useState<ChapterOption[]>([])
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)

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

  async function choose(chapterId: string | null) {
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

  return (
    <Screen>
      <Banner text={error ?? (thread ? null : 'Thread not found')} />
      {ready ? null : <Loading />}
      {thread?.chapterId ? (
        <Pressable accessibilityRole="button" onPress={() => void choose(null)} style={styles.card}>
          <Text style={styles.label}>Remove chapter</Text>
        </Pressable>
      ) : null}
      {ready && books.length === 0 ? (
        <Text style={styles.muted}>No books yet. Add them in Echo.</Text>
      ) : null}
      {books.map((book) => {
        const items = chapters.filter((chapter) => chapter.bookId === book.id)
        return (
          <View key={book.id} style={{ gap: 8 }}>
            <Text style={styles.label}>
              {book.title}
              {book.author ? ` · ${book.author}` : ''}
            </Text>
            {items.length === 0 ? <Text style={styles.muted}>No chapters</Text> : null}
            {items.map((chapter) => {
              const selected = thread?.chapterId === chapter.id
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={chapter.id}
                  onPress={() => void choose(chapter.id)}
                  style={styles.card}
                >
                  <Text style={{ color: '#1c1917', fontWeight: selected ? '700' : '500' }}>
                    {selected ? '✓ ' : ''}
                    {chapter.title}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        )
      })}
    </Screen>
  )
}
