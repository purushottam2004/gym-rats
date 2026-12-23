import { showToast } from '@rn/ui'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ChoiceRow } from '../../components/ChoiceRow'
import { UnitPicker } from '../../components/UnitPicker'
import { useAssets } from '../../data/AssetsProvider'
import { saveRate } from '../../lib/db'
import { parseQuantity, unitChoices } from '../../lib/model'
import { Field, PrimaryButton, useChrome } from '../../ui/chrome'

export default function RatesScreen() {
  const { colors, styles } = useChrome()
  const { ready, error, units, rates, refresh } = useAssets()
  const choices = unitChoices(units)
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [rate, setRate] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useFocusEffect(
    useCallback(() => {
      void refresh()
    }, [refresh]),
  )

  const from = fromId || units[0]?.id || ''
  const to = toId || units.find((unit) => unit.id !== from)?.id || ''

  async function save() {
    if (!from || !to || from === to) {
      setFormError('Pick two different units')
      return
    }
    const parsed = parseQuantity(rate, 'A rate')
    if (typeof parsed !== 'string') {
      setFormError(parsed.error)
      return
    }
    if (Number(parsed) <= 0) {
      setFormError('A rate must be greater than zero')
      return
    }
    setSaving(true)
    const message = await saveRate(from, to, parsed)
    setSaving(false)
    if (message) {
      setFormError(message)
      return
    }
    setFormError(null)
    setRate('')
    await refresh()
    showToast({ message: 'Rate saved' })
  }

  return (
    <SafeAreaView edges={['top']} style={styles.page}>
      <View style={styles.header}>
        <Text style={styles.title}>Rates</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!ready ? <Text style={styles.muted}>Loading</Text> : null}
        {ready && error ? <Text style={styles.error}>{error}</Text> : null}
        {formError ? <Text style={styles.error}>{formError}</Text> : null}
        <Text style={styles.muted}>1 of the first unit equals this many of the second.</Text>
        <Text style={styles.label}>From</Text>
        <ChoiceRow labels={choices.labels} onChange={setFromId} options={choices.options} value={from} />
        <Text style={styles.label}>To</Text>
        <ChoiceRow labels={choices.labels} onChange={setToId} options={choices.options} value={to} />
        <Field keyboardType="decimal-pad" label="Rate" onChangeText={setRate} value={rate} />
        <PrimaryButton disabled={saving} label="Save rate" onPress={() => void save()} />
        <Text style={styles.label}>Add a unit</Text>
        <UnitPicker
          onChange={setFromId}
          onCreated={refresh}
          showChoices={false}
          units={units}
          value={from}
        />
        <Text style={styles.label}>Saved rates</Text>
        {ready && rates.length === 0 ? <Text style={styles.muted}>No rates yet.</Text> : null}
        {rates.map((item) => {
          const fromName = units.find((unit) => unit.id === item.fromUnitId)?.name ?? 'Unit'
          const toName = units.find((unit) => unit.id === item.toUnitId)?.name ?? 'Unit'
          return (
            <Pressable
              key={`${item.fromUnitId}-${item.toUnitId}`}
              onPress={() => {
                setFromId(item.fromUnitId)
                setToId(item.toUnitId)
                setRate(item.rate)
                setFormError(null)
              }}
              style={[styles.card, { borderColor: colors.line }]}
            >
              <Text style={{ color: colors.ink, fontWeight: '600' }}>
                1 {fromName} = {item.rate} {toName}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>
    </SafeAreaView>
  )
}
