import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { Pressable, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { NoteView } from '../../components/NoteView'
import { useNotes } from '../../lib/notes'
import { useTheme } from '../../theme/ThemeProvider'

export default function NoteScreen() {
  const { id, new: isNew } = useLocalSearchParams<{ id: string; new?: string }>()
  const { colors } = useTheme()
  const { tree } = useNotes()
  const router = useRouter()

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.page }}>
      <Stack.Screen
        options={{
          title: tree.byId.get(id)?.title || 'Untitled',
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push('/search')}>
              <Text style={{ color: colors.ink, fontWeight: '600', paddingHorizontal: 8 }}>Search</Text>
            </Pressable>
          ),
        }}
      />
      <NoteView focusTitle={isNew === '1'} key={id} noteId={id} />
    </SafeAreaView>
  )
}
