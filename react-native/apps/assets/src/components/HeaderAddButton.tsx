import { Pressable, StyleSheet } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useChrome } from '../ui/chrome'

/** Exchange control for the Accounts header, placed just left of Add account. */
export function HeaderTransferButton({
  label,
  onPress,
  disabled,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  const { colors } = useChrome()
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={[styles.hit, disabled && styles.disabled]}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M7 7h11M15 4l3 3-3 3M17 17H6M9 14l-3 3 3 3"
          stroke={colors.ink}
          strokeWidth={2.25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </Pressable>
  )
}

/** Plus control for the home header, placed just left of the profile circle. */
export function HeaderAddButton({
  label,
  onPress,
  disabled,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  const { colors } = useChrome()
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={[styles.hit, disabled && styles.disabled]}
    >
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 5v14M5 12h14"
          stroke={colors.ink}
          strokeWidth={2.25}
          strokeLinecap="round"
        />
      </Svg>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  hit: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
})
