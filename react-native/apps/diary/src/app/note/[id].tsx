import { useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { NoteView } from '../../components/NoteView'
import { useTheme } from '../../theme/ThemeProvider'

export default function NoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { colors } = useTheme()

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.page }}>
      <NoteView noteId={id} />
    </SafeAreaView>
  )
}
