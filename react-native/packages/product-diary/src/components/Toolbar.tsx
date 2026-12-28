import type { ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type TextStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { formatKey, TOOLBAR, type EditorCommand } from '../lib/editor'
import { useTheme } from '../theme/ThemeProvider'

/** Line icons on a 24px grid. */
const ICONS: Record<string, string> = {
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  redo: 'm15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1-1',
  insertUnorderedList: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  insertOrderedList: 'M10 6h10M10 12h10M10 18h10M4 4.5h1.5V9M4 9h3M4 15h3l-3 4h3',
}

const LETTERS: Record<string, { text: string; style?: TextStyle }> = {
  bold: { text: 'B', style: { fontWeight: '900' } },
  italic: { text: 'I', style: { fontStyle: 'italic' } },
  underline: { text: 'U', style: { textDecorationLine: 'underline' } },
  h1: { text: 'H1' },
  h2: { text: 'H2' },
  p: { text: '¶' },
}

/** Undo and redo lead, since a phone keyboard has no keys for them. */
const HISTORY = TOOLBAR.filter((tool) => tool.command === 'undo' || tool.command === 'redo')
const FORMATS = TOOLBAR.filter((tool) => !HISTORY.includes(tool))

function ToolButton({
  name,
  active,
  onPress,
  children,
}: {
  name: string
  active?: boolean
  onPress: () => void
  children: (color: string) => ReactNode
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityLabel={name}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      aria-pressed={active}
      onPress={onPress}
      style={[
        styles.button,
        {
          borderColor: active ? colors.button : colors.line,
          backgroundColor: active ? colors.button : colors.card,
        },
      ]}
    >
      {children(active ? colors.buttonText : colors.ink)}
    </Pressable>
  )
}

function Icon({ path, color }: { path: string; color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d={path} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}

export function Toolbar({
  formatting,
  active,
  onCommand,
  onLink,
  onImage,
  onDone,
}: {
  /** Off while the title or the HTML source has the keyboard. */
  formatting: boolean
  /** Format keys that are on where the cursor is. */
  active: string[]
  onCommand: (command: EditorCommand) => void
  onLink: () => void
  onImage: () => void
  /** Closes the keyboard. Left out where there is none. */
  onDone?: () => void
}) {
  const { colors } = useTheme()

  function button(tool: (typeof TOOLBAR)[number]) {
    const key = formatKey(tool)
    const letter = LETTERS[key]
    return (
      <ToolButton
        active={active.includes(key)}
        key={tool.name}
        name={tool.name}
        onPress={() => onCommand(tool)}
      >
        {(color) =>
          ICONS[key] ? (
            <Icon color={color} path={ICONS[key]} />
          ) : (
            <Text style={[styles.letter, { color }, letter?.style]}>{letter?.text ?? tool.label}</Text>
          )
        }
      </ToolButton>
    )
  }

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
            {HISTORY.map(button)}
            <ToolButton name="Add image" onPress={onImage}>
              {(color) => <Icon color={color} path={ICONS.image!} />}
            </ToolButton>
            <ToolButton name="Link to a note" onPress={onLink}>
              {(color) => <Icon color={color} path={ICONS.link!} />}
            </ToolButton>
            {FORMATS.map(button)}
          </>
        ) : null}
      </ScrollView>
      {onDone ? (
        <View style={styles.done}>
          <ToolButton name="Close keyboard" onPress={onDone}>
            {(color) => <Text style={[styles.letter, { color }]}>Done</Text>}
          </ToolButton>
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
  letter: { fontSize: 15, fontWeight: '600' },
})
