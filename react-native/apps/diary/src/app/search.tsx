import { useEffect, useState } from 'react'
import { FlatList, Pressable, StyleSheet, Text, TextInput } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useNotePath } from '../components/NotePicker'
import { searchNotes, type SearchHit } from '../lib/db'
import { useNotes } from '../lib/notes'
import { useTheme } from '../theme/ThemeProvider'

export default function SearchScreen() {
  const { colors } = useTheme()
  const { open } = useNotes()
  const path = useNotePath()
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<{ query: string; hits: SearchHit[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const wanted = query.trim()

  useEffect(() => {
    if (!wanted) return
    let stale = false
    const timer = setTimeout(() => {
      void searchNotes(wanted).then((found) => {
        if (stale) return
        if ('error' in found) setError(found.error)
        else {
          setError(null)
          setResult({ query: wanted, hits: found.data })
        }
      })
    }, 250)
    return () => {
      stale = true
      clearTimeout(timer)
    }
  }, [wanted])

  const hits = wanted && result ? result.hits : []

  return (
    <SafeAreaView edges={['bottom']} style={[styles.page, { backgroundColor: colors.page }]}>
      <TextInput
        autoCorrect={false}
        autoFocus
        clearButtonMode="while-editing"
        onChangeText={setQuery}
        placeholder="Search titles and text"
        placeholderTextColor={colors.muted}
        returnKeyType="search"
        style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.card }]}
        value={query}
      />
      {error ? <Text style={[styles.note, { color: colors.danger }]}>{error}</Text> : null}
      {wanted && result?.query === wanted && hits.length === 0 ? (
        <Text style={[styles.note, { color: colors.muted }]}>No notes match.</Text>
      ) : null}
      <FlatList
        data={hits}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(hit) => hit.id}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="link"
            onPress={() => open(item.id)}
            style={[styles.hit, { borderColor: colors.line }]}
          >
            <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '600' }}>
              {item.title || 'Untitled'}
            </Text>
            {path(item.id) ? (
              <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>
                {path(item.id)}
              </Text>
            ) : null}
            {item.snippet ? (
              <Text numberOfLines={2} style={{ color: colors.muted }}>
                {item.snippet}
              </Text>
            ) : null}
          </Pressable>
        )}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  input: { margin: 16, marginBottom: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontSize: 16 },
  note: { paddingHorizontal: 16, paddingVertical: 8 },
  hit: { paddingHorizontal: 16, paddingVertical: 12, gap: 2, borderBottomWidth: StyleSheet.hairlineWidth },
})
