import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { TOOLBAR, type EditorCommand } from '../lib/editor'
import { useTheme } from '../theme/ThemeProvider'

function ToolButton({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityLabel={name}
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.button, { borderColor: colors.line, backgroundColor: colors.card }]}
    >
      <Text style={{ color: colors.ink, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  )
}

export function Toolbar({
  formatting,
  onCommand,
  onLink,
  onImage,
  onDone,
}: {
  /** Off while the title or the HTML source has the keyboard. */
  formatting: boolean
  onCommand: (command: EditorCommand) => void
  onLink: () => void
  onImage: () => void
  /** Closes the keyboard. Left out where there is none. */
  onDone?: () => void
}) {
  const { colors } = useTheme()
  return (
    <View style={[styles.bar, { borderColor: colors.line, backgroundColor: colors.page }]}>
      <ScrollView
        contentContainerStyle={styles.tools}
        horizontal
        keyboardShouldPersistTaps="always"
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
      >
        {formatting ? (
          <>
            <ToolButton label="Image" name="Add image" onPress={onImage} />
            <ToolButton label="Link" name="Link to a note" onPress={onLink} />
            {TOOLBAR.map((tool) => (
              <ToolButton
                key={tool.name}
                label={tool.label}
                name={tool.name}
                onPress={() => onCommand(tool)}
              />
            ))}
          </>
        ) : null}
      </ScrollView>
      {onDone ? (
        <View style={styles.done}>
          <ToolButton label="Done" name="Close keyboard" onPress={onDone} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  scroll: { flex: 1 },
  tools: { gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  done: { paddingRight: 12, paddingLeft: 6 },
  button: {
    minWidth: 40,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
})
