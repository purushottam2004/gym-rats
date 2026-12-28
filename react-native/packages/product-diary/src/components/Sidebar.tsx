import { ScrollView, StyleSheet, View } from 'react-native'
import { useNotes } from '../lib/notes'
import { useTheme } from '../theme/ThemeProvider'
import { PageTree } from './PageTree'

/** The page tree, shown beside the note on a wide browser window. */
export function Sidebar() {
  const { colors } = useTheme()
  const { open } = useNotes()

  return (
    <View style={[styles.sidebar, { borderColor: colors.line, backgroundColor: colors.card }]}>
      <ScrollView contentContainerStyle={styles.tree}>
        <PageTree onOpen={(id) => open(id)} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  sidebar: { width: 260, borderRightWidth: StyleSheet.hairlineWidth },
  tree: { paddingVertical: 12 },
})
