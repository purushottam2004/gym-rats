import { Stack, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { SearchButton } from '../../components/HeaderButtons'
import { NoteView } from '../../components/NoteView'
import { useNotes } from '../../lib/notes'
import { useTheme } from '../../theme/ThemeProvider'

export default function NoteScreen() {
  const { id, new: isNew } = useLocalSearchParams<{ id: string; new?: string }>()
  const { colors } = useTheme()
  const { tree } = useNotes()

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.page }}>
      <Stack.Screen
        options={{
          title: tree.byId.get(id)?.title || 'Untitled',
          headerRight: () => <SearchButton />,
        }}
      />
      <NoteView focusTitle={isNew === '1'} key={id} noteId={id} />
    </SafeAreaView>
  )
}
