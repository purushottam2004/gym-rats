import { SwipeRow } from '@rn/ui'
import { Bell, BellOff, Check, Undo2 } from 'lucide-react-native'
import { type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { habitProgressRatio } from '../lib/habitProgress'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'
import { RatioProgressFill } from './RatioProgressFill'

type ReminderMuteControl = {
  /** True when reminders are muted for the selected day only. */
  muted: boolean
  /** Habit has overall remind_enabled; when false the bell is shown off and disabled. */
  remindersConfigured: boolean
  onToggle: () => void
}

type Props = {
  name: string
  done: number
  target: number
  complete: boolean
  /** Local clock label when complete, e.g. "8:42 AM". */
  completedLabel?: string | null
  /** Secondary muted line under the title when not complete (e.g. overdue). */
  subtitle?: string | null
  /** Optional leading content (e.g. chapter ordinal badge). */
  leading?: ReactNode
  /** Day-only reminder mute bell (inside the swipe row, before the title). */
  reminderMute?: ReminderMuteControl
  /** Replaces the done/target meta when set (e.g. pencil edit control). */
  trailing?: ReactNode
  first?: boolean
  readOnly?: boolean
  onIncrement: () => void
  onDecrement: () => void
}

/**
 * Swipe right (+1) / left (−1). Gmail-style underlay icon scales as you drag.
 * Green bar fills from the left by done/target (e.g. 2/3 → two-thirds width).
 */
export function HabitSwipeRow({
  name,
  done,
  target,
  complete,
  completedLabel,
  subtitle,
  leading,
  reminderMute,
  trailing,
  first,
  readOnly,
  onIncrement,
  onDecrement,
}: Props) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const progress = habitProgressRatio(done, target)
  const muteInteractive = reminderMute != null && reminderMute.remindersConfigured
  const muteShownOff = reminderMute != null && (!reminderMute.remindersConfigured || reminderMute.muted)

  const MuteIcon = muteShownOff ? BellOff : Bell
  const muteBell =
    reminderMute != null ? (
      <Pressable
        accessibilityLabel={
          !reminderMute.remindersConfigured
            ? 'Reminders are off for this habit'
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
    ) : null

  return (
    <SwipeRow
      right={
        readOnly
          ? undefined
          : {
              onSwipe: onIncrement,
              background: colors.habitCompleteBg,
              chip: colors.habitCompleteBorder,
              icon: <Check color="#ffffff" size={22} strokeWidth={2.5} />,
            }
      }
      left={
        readOnly
          ? undefined
          : {
              onSwipe: onDecrement,
              background: colors.dangerSoft,
              chip: colors.danger,
              icon: <Undo2 color="#ffffff" size={20} strokeWidth={2.5} />,
            }
      }
      style={first && screen.rowFirst}
      rowStyle={[
        screen.row,
        styles.foreground,
        first && screen.rowFirst,
        {
          backgroundColor: colors.surface,
          borderLeftWidth: progress > 0 ? 3 : 0,
          borderLeftColor: progress > 0 ? colors.habitCompleteBorder : 'transparent',
        },
      ]}
    >
      <RatioProgressFill ratio={progress} color={colors.habitCompleteBg} />
      {muteBell != null || leading != null ? (
        <View style={[styles.leading, styles.content]}>
          {muteBell}
          {leading}
        </View>
      ) : null}
      <View style={[screen.rowMain, styles.content]}>
        <Text style={screen.rowTitle}>{name}</Text>
        {complete && completedLabel ? (
          <Text style={[screen.muted, styles.completedAt]}>Done {completedLabel}</Text>
        ) : subtitle ? (
          <Text style={[screen.muted, styles.completedAt]}>{subtitle}</Text>
        ) : null}
      </View>
      {trailing != null ? (
        <View style={[styles.trailing, styles.content]}>{trailing}</View>
      ) : (
        <Text
          style={[
            screen.rowMeta,
            styles.content,
            (complete || progress > 0) && {
              color: colors.habitCompleteText,
              fontWeight: '700',
            },
          ]}
        >
          {done}/{target}
        </Text>
      )}
    </SwipeRow>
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
  foreground: {
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  content: {
    zIndex: 1,
  },
  leading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  completedAt: {
    marginTop: 2,
    fontSize: 12,
  },
})
