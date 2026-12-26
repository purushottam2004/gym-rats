import { ChevronDown, ChevronRight } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { habitSectionProgress, type HabitProgressPart } from '../lib/habitProgress'
import { HabitProgressFill } from './HabitProgressFill'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'

type Props = {
  title: string
  parts: HabitProgressPart[]
  /** Pass both to make the header a toggle; leave out for a plain title row. */
  collapsed?: boolean
  onToggle?: () => void
}

/** Section title row with frequency-weighted green fill (same look as habit rows). */
export function HabitSectionHeader({ title, parts, collapsed = false, onToggle }: Props) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const { done, target, ratio, complete } = habitSectionProgress(parts)

  const Chevron = collapsed ? ChevronRight : ChevronDown

  const rowStyle = [
    screen.row,
    screen.rowFirst,
    styles.row,
    {
      backgroundColor: colors.surface,
      borderLeftWidth: ratio > 0 ? 3 : 0,
      borderLeftColor: ratio > 0 ? colors.habitCompleteBorder : 'transparent',
    },
  ]
  const content = (
    <>
      <HabitProgressFill parts={parts} />
      {onToggle ? (
        <View style={styles.content}>
          <Chevron color={colors.accent} size={18} strokeWidth={2.25} />
        </View>
      ) : null}
      <Text style={[screen.muted, screen.rowMain, styles.content]}>{title}</Text>
      {target > 0 ? (
        <Text
          style={[
            screen.rowMeta,
            styles.content,
            (complete || ratio > 0) && {
              color: colors.habitCompleteText,
              fontWeight: '700',
            },
          ]}
        >
          {done}/{target}
        </Text>
      ) : null}
    </>
  )

  // A plain View when there is nothing to toggle, so a wrapping Pressable keeps its taps.
  if (!onToggle) return <View style={rowStyle}>{content}</View>

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: !collapsed }}
      onPress={onToggle}
      style={rowStyle}
    >
      {content}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    overflow: 'hidden',
  },
  content: {
    zIndex: 1,
  },
})
