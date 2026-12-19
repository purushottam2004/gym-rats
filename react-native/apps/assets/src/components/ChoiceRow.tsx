import { Pressable, Text, View } from 'react-native'
import { useChrome } from '../ui/chrome'

export function ChoiceRow<T extends string>({
  options,
  value,
  onChange,
  labels,
}: {
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  labels: Record<T, string>
}) {
  const { colors } = useChrome()
  return (
    <View style={row.wrap}>
      {options.map((option) => {
        const selected = option === value
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            key={option}
            onPress={() => onChange(option)}
            style={[
              row.item,
              {
                backgroundColor: selected ? colors.button : colors.card,
                borderColor: selected ? colors.button : colors.lineStrong,
              },
            ]}
          >
            <Text style={[row.text, { color: selected ? colors.buttonText : colors.ink }]}>
              {labels[option]}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const row = {
  wrap: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  item: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  text: { fontWeight: '600' as const },
}
