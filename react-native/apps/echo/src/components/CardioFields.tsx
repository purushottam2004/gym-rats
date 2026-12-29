import { Text, View } from 'react-native'
import type { Cardio } from '../lib/liftProgress'
import { useScreenStyles } from '../theme/ThemeProvider'
import { NumberStepper } from './NumberStepper'

const FIELDS = [
  ['minutes', 'Time (minutes)', 1, 1],
  ['speed', 'Speed', 0.5, 0],
  ['incline', 'Incline', 1, 0],
] as const

type Props = { value: Cardio; disabled?: boolean; onChange: (next: Cardio) => void }

export function CardioFields({ value, disabled, onChange }: Props) {
  const screen = useScreenStyles()
  return (
    <View style={{ gap: 8 }}>
      {FIELDS.map(([key, title, step, min]) => (
        <View key={key} style={{ gap: 4 }}>
          <Text style={screen.label}>{title}</Text>
          <NumberStepper
            accessibilityLabel={title}
            decrementDisabled={value[key] <= min}
            disabled={disabled}
            onDecrement={() => onChange({ ...value, [key]: Math.max(min, value[key] - step) })}
            onIncrement={() => onChange({ ...value, [key]: value[key] + step })}
            valueLabel={String(value[key])}
          />
        </View>
      ))}
    </View>
  )
}
