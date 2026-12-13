import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { AppTextInput } from '../components/AppTextInput'
import { LoadingBlock } from '../components/BrandLoader'
import { Screen } from '../components/Screen'
import { useScreenStyles } from '../theme/ThemeProvider'
import {
  compositionBaseHint,
  compositionPartsFromAmounts,
  nutrientsFromParts,
} from '../lib/composition'
import {
  basisForMeasure,
  createFoodComposition,
  loadFoods,
  measureLabel,
  type Basis,
  type Food,
  type Measure,
} from '../lib/gym'
import { foodBasisLabel, formatNutrientTotal } from '../lib/nutrition'

export default function NewCompositionScreen() {
  const screen = useScreenStyles()
  const router = useRouter()
  const [name, setName] = useState('')
  const [measure, setMeasure] = useState<Measure>('unit')
  const [basis, setBasis] = useState<Basis>('per_100')
  const [foods, setFoods] = useState<Food[]>([])
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [hydrated, setHydrated] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void loadFoods()
      .then(setFoods)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Could not load foods'))
      .finally(() => setHydrated(true))
  }, [])

  const resolvedBasis = basisForMeasure(measure, basis)
  const chosen = foods.flatMap((food) => {
    const raw = amounts[food.id]?.trim()
    if (!raw) return []
    const amount = Number(raw)
    if (!(amount > 0)) return []
    return [{ food, amount }]
  })
  const combined = nutrientsFromParts(
    chosen.map(({ food, amount }) => ({
      amount,
      measure: food.measure,
      basis: food.basis,
      nutrients: food.nutrients.map((row) => ({
        id: row.nutrient.id,
        name: row.nutrient.name,
        unit: row.nutrient.unit,
        amount: row.amount,
      })),
    })),
  )

  async function save() {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const parts = compositionPartsFromAmounts(foods, amounts)
      await createFoodComposition({
        name,
        measure,
        basis: resolvedBasis,
        parts,
      })
      router.back()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create composition')
      setSaving(false)
    }
  }

  return (
    <Screen
      footer={
        <Pressable
          accessibilityRole="button"
          disabled={saving || !hydrated}
          onPress={() => void save()}
          style={[screen.save, (saving || !hydrated) && screen.buttonDisabled]}
        >
          <Text style={screen.buttonText}>Create composition</Text>
        </Pressable>
      }
    >
      <Text style={screen.title}>New composition</Text>
      <Text style={screen.muted}>The parts stay on this food. This cannot be edited later.</Text>
      {error ? <Text style={screen.error}>{error}</Text> : null}
      <Text style={screen.label}>Name</Text>
      <AppTextInput onChangeText={setName} style={screen.input} value={name} />
      <View style={screen.card}>
        <Pressable onPress={() => setMeasure('unit')} style={[screen.row, screen.rowFirst]}>
          <Text style={screen.rowTitle}>Unit</Text>
          <Text style={screen.muted}>{measure === 'unit' ? 'Selected' : ''}</Text>
        </Pressable>
        <Pressable onPress={() => setMeasure('g')} style={screen.row}>
          <Text style={screen.rowTitle}>Grams</Text>
          <Text style={screen.muted}>{measure === 'g' ? 'Selected' : ''}</Text>
        </Pressable>
        <Pressable onPress={() => setMeasure('ml')} style={screen.row}>
          <Text style={screen.rowTitle}>Millilitres</Text>
          <Text style={screen.muted}>{measure === 'ml' ? 'Selected' : ''}</Text>
        </Pressable>
        {measure === 'g' ? (
          <Pressable
            onPress={() => setBasis((current) => (current === 'per_100' ? 'per_kg' : 'per_100'))}
            style={screen.row}
          >
            <Text style={screen.rowTitle}>{basis === 'per_kg' ? 'Per kilogram' : 'Per 100 g'}</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={screen.muted}>{compositionBaseHint(measure, resolvedBasis)}</Text>
      {!hydrated ? (
        <LoadingBlock label="Loading foods" />
      ) : foods.length < 2 ? (
        <Text style={screen.muted}>Add at least two foods to your catalog first.</Text>
      ) : (
        <>
          <Text style={screen.muted}>Leave a food blank to leave it out. Use at least two.</Text>
          <View style={screen.card}>
            {foods.map((food, index) => (
              <View key={food.id} style={[screen.row, index === 0 && screen.rowFirst]}>
                <View style={screen.rowMain}>
                  <Text style={screen.rowTitle}>{food.name}</Text>
                  <Text style={screen.muted}>
                    {food.parts.length > 0
                      ? `${measureLabel(food.measure)} · composition`
                      : measureLabel(food.measure)}
                  </Text>
                </View>
                <AppTextInput
                  accessibilityLabel={`Amount of ${food.name}`}
                  keyboardType="decimal-pad"
                  onChangeText={(value) => setAmounts((current) => ({ ...current, [food.id]: value }))}
                  placeholder={measureLabel(food.measure)}
                  style={[screen.input, { width: 90, paddingVertical: 6 }]}
                  value={amounts[food.id] ?? ''}
                />
              </View>
            ))}
          </View>
          {chosen.length > 0 ? (
            <>
              <Text style={screen.label}>Combined · {foodBasisLabel(measure, resolvedBasis)}</Text>
              <View style={screen.card}>
                {combined.length > 0 ? (
                  combined.map((line, index) => (
                    <View key={line.id} style={[screen.row, index === 0 && screen.rowFirst]}>
                      <Text style={screen.rowTitle}>{line.name}</Text>
                      <Text style={screen.rowMeta}>
                        {formatNutrientTotal(line.amount)} {line.unit}
                      </Text>
                    </View>
                  ))
                ) : (
                  <View style={[screen.row, screen.rowFirst]}>
                    <Text style={screen.muted}>No nutrients in these amounts.</Text>
                  </View>
                )}
              </View>
            </>
          ) : null}
        </>
      )}
    </Screen>
  )
}
