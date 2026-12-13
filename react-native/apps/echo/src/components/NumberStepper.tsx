import { Minus, Plus } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { useScreenStyles, useTheme } from '../theme/ThemeProvider'

type Props = {
  valueLabel: string
  onDecrement: () => void
  onIncrement: () => void
  disabled?: boolean
  /** Accessibility name for the control (e.g. Reps, Kilograms). */
  accessibilityLabel: string
  /** Soften the minus control when already at the floor. */
  decrementDisabled?: boolean
}

/**
 * Non-editable [- value +] counter. Value sits in a shaded well so it does not
 * read as a text field.
 */
export function NumberStepper({
  valueLabel,
  onDecrement,
  onIncrement,
  disabled = false,
  accessibilityLabel,
  decrementDisabled = false,
}: Props) {
  const screen = useScreenStyles()
  const { colors } = useTheme()
  const minusBlocked = disabled || decrementDisabled

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="adjustable"
      style={screen.stepper}
    >
      <Pressable
        accessibilityLabel={`Decrease ${accessibilityLabel}`}
        accessibilityRole="button"
        disabled={minusBlocked}
        hitSlop={4}
        onPress={onDecrement}
        style={({ pressed }) => [
          screen.stepperButton,
          minusBlocked && screen.stepperButtonDisabled,
          pressed && !minusBlocked && screen.stepperButtonPressed,
        ]}
      >
        <Minus color={minusBlocked ? colors.textMuted : colors.setSelectedBg} size={20} strokeWidth={2.5} />
      </Pressable>
      <View style={screen.stepperValueWell}>
        <Text style={screen.stepperValueText}>{valueLabel}</Text>
      </View>
      <Pressable
        accessibilityLabel={`Increase ${accessibilityLabel}`}
        accessibilityRole="button"
        disabled={disabled}
        hitSlop={4}
        onPress={onIncrement}
        style={({ pressed }) => [
          screen.stepperButton,
          disabled && screen.stepperButtonDisabled,
          pressed && !disabled && screen.stepperButtonPressed,
        ]}
      >
        <Plus color={disabled ? colors.textMuted : colors.setSelectedBg} size={20} strokeWidth={2.5} />
      </Pressable>
    </View>
  )
}
