import { Bell, BellOff } from 'lucide-react-native'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import {
  formatNutrientGoalMeta,
  type NutritionProgressLine,
} from '../lib/nutrition'
import { InfoButton } from './InfoButton'
import { RatioProgressFill } from './RatioProgressFill'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'

type ReminderMuteControl = {
  /** True when reminders are muted for the selected day only. */
  muted: boolean
  /** Nutrient has overall remind_enabled; when false the bell is shown off and disabled. */
  remindersConfigured: boolean
  onToggle: () => void
}

type Props = {
  line: NutritionProgressLine
  first?: boolean
  onInfo?: () => void
  /** Day-only reminder mute bell (before the nutrient name). */
  reminderMute?: ReminderMuteControl
}

/**
 * Nutrition summary row with a left→right fill. When the bar has progress, name
 * and amounts use habitCompleteText — same readable treatment as Habits rows.
 */
export function NutrientProgressRow({ line, first, onInfo, reminderMute }: Props) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const hasBand = line.min != null || line.max != null
  const fill = line.progress == null ? 0 : Math.max(0, Math.min(1, line.progress))
  const meta = formatNutrientGoalMeta(line.total, line.min, line.max, line.unit)
  const fillColor = hasBand ? line.fillColor : null
  const onFill = fillColor != null && fill > 0
  const muteInteractive = reminderMute != null && reminderMute.remindersConfigured
  const muteShownOff =
    reminderMute != null && (!reminderMute.remindersConfigured || reminderMute.muted)
  const MuteIcon = muteShownOff ? BellOff : Bell

  return (
    <View style={[screen.row, first && screen.rowFirst]}>
      {fillColor ? <RatioProgressFill ratio={fill} color={fillColor} /> : null}
      {reminderMute != null ? (
        <Pressable
          accessibilityLabel={
            !reminderMute.remindersConfigured
              ? 'Reminders are off for this nutrient'
              : muteShownOff
                ? 'Reminders muted for this day — tap to turn on'
                : 'Reminders on for this day — tap to mute today only'
          }
          accessibilityRole="button"
          disabled={!muteInteractive}
          hitSlop={8}
          onPress={muteInteractive ? reminderMute.onToggle : undefined}
          style={({ pressed }) => [
            styles.muteButton,
            styles.content,
            pressed && muteInteractive && screen.rowPressed,
            !muteInteractive && styles.muteDisabled,
          ]}
        >
          <MuteIcon
            color={muteShownOff ? colors.tabInactive : colors.accent}
            size={20}
            strokeWidth={2.1}
          />
        </Pressable>
      ) : null}
      <Text
        style={[
          screen.rowTitle,
          screen.rowMain,
          styles.content,
          onFill && { color: colors.habitCompleteText },
        ]}
      >
        {line.name}
      </Text>
      <View style={[screen.choiceTrail, styles.content]}>
        <Text
          style={[
            screen.nutrientMeta,
            onFill && { color: colors.habitCompleteText, fontWeight: '700' },
          ]}
        >
          {meta}
        </Text>
        {onInfo ? <InfoButton onPress={onInfo} /> : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  muteButton: {
    paddingVertical: 2,
    paddingRight: 2,
  },
  muteDisabled: {
    opacity: 0.55,
  },
  content: {
    zIndex: 1,
  },
})
