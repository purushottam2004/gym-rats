import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { createKind } from '../lib/db'
import { kindChoices, kindNameError, type AccountKind, type CustomKind } from '../lib/model'
import { Field, PrimaryButton, useChrome } from '../ui/chrome'
import { ChoiceRow } from './ChoiceRow'

export function KindPicker({
  kinds,
  value,
  onChange,
  onCreated,
}: {
  kinds: CustomKind[]
  value: AccountKind
  onChange: (kind: AccountKind) => void
  onCreated: () => Promise<void>
}) {
  const { colors, styles } = useChrome()
  const choices = kindChoices(kinds)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function add() {
    const invalid = kindNameError(name, kinds)
    if (invalid) {
      setError(invalid)
      return
    }
    setSaving(true)
    const result = await createKind(name)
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
      <ChoiceRow labels={choices.labels} onChange={onChange} options={choices.options} value={value} />
      {adding ? (
        <View style={{ gap: 8 }}>
          <Field label="New kind" onChangeText={setName} value={name} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton disabled={saving} label="Add kind" onPress={() => void add()} />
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
            accessibilityLabel="Add kind"
            accessibilityRole="button"
            onPress={() => setAdding(true)}
            style={[
              plus.button,
              { backgroundColor: colors.card, borderColor: colors.lineStrong },
            ]}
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
