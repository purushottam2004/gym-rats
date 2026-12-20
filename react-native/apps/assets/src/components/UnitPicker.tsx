import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { createUnit } from '../lib/db'
import { unitChoices, unitNameError, type AssetUnit } from '../lib/model'
import { Field, PrimaryButton, useChrome } from '../ui/chrome'
import { ChoiceRow } from './ChoiceRow'

export function UnitPicker({
  units,
  value,
  onChange,
  onCreated,
  showChoices = true,
}: {
  units: AssetUnit[]
  value: string
  onChange: (unitId: string) => void
  onCreated: () => Promise<void>
  showChoices?: boolean
}) {
  const { colors, styles } = useChrome()
  const choices = unitChoices(units)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function add() {
    const invalid = unitNameError(name, units)
    if (invalid) {
      setError(invalid)
      return
    }
    setSaving(true)
    const result = await createUnit(name)
    setSaving(false)
    if ('error' in result) {
      setError(result.error)
      return
    }
    setName('')
    setError(null)
    setAdding(false)
    await onCreated()
    onChange(result.id)
  }

  return (
    <View style={{ gap: 8 }}>
      {showChoices ? (
        <ChoiceRow labels={choices.labels} onChange={onChange} options={choices.options} value={value} />
      ) : null}
      {adding ? (
        <View style={{ gap: 8 }}>
          <Field autoCapitalize="characters" label="New unit" onChangeText={setName} value={name} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton disabled={saving} label="Add unit" onPress={() => void add()} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setAdding(false)
              setName('')
              setError(null)
            }}
          >
            <Text style={styles.muted}>Cancel</Text>
          </Pressable>
        </View>
      ) : (
        <View style={plus.row}>
          <Pressable
            accessibilityLabel="Add unit"
            accessibilityRole="button"
            onPress={() => setAdding(true)}
            style={[plus.button, { backgroundColor: colors.card, borderColor: colors.lineStrong }]}
          >
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 5v14M5 12h14"
                stroke={colors.ink}
                strokeWidth={2.25}
                strokeLinecap="round"
              />
            </Svg>
          </Pressable>
        </View>
      )}
    </View>
  )
}

const plus = {
  row: { flexDirection: 'row' as const },
  button: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
}
