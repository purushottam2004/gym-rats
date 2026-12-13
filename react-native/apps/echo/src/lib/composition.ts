import type { Basis, Measure } from './measure'
import type { NutritionFood } from './nutrition'

/** Same sizes as nutrientBasisSize. Kept local so this file has no runtime imports. */
function basisSize(measure: Measure, basis: Basis): number {
  if (measure === 'unit') return 1
  if (basis === 'per_kg') return 1000
  return 100
}

function scaledAmount(intakeAmount: number, measure: Measure, basis: Basis, perBasis: number): number {
  return (intakeAmount / basisSize(measure, basis)) * perBasis
}

function formatAmount(total: number): string {
  if (Number.isInteger(total) || Math.abs(total - Math.round(total)) < 1e-6) {
    return String(Math.round(total))
  }
  return total.toFixed(1)
}

function measureName(measure: Measure): string {
  if (measure === 'unit') return 'Unit'
  return measure
}

function basisName(measure: Measure, basis: Basis, isOther?: boolean): string {
  if (isOther) return 'This entry'
  if (measure === 'unit') return 'Per Unit'
  if (basis === 'per_kg') return 'Per kilogram'
  if (measure === 'ml') return 'Per 100 ml'
  return 'Per 100 g'
}

/** One catalog food and how much of it, in that food's measure, is in the mix. */
export type CompositionPartSource = {
  amount: number
  measure: Measure
  basis: Basis
  nutrients: {
    id: string
    name: string
    unit: string
    amount: number
  }[]
}

export type CombinedNutrient = {
  id: string
  name: string
  unit: string
  amount: number
}

export type FoodPartView = {
  id: string
  name: string
  measure: Measure
  amount: number
}

/**
 * Nutrient amounts for one base of a composition.
 * Scaling matches nutrientFromIntake: part amount against the component's base.
 */
export function nutrientsFromParts(parts: CompositionPartSource[]): CombinedNutrient[] {
  const totals = new Map<string, CombinedNutrient>()

  for (const part of parts) {
    if (!(part.amount > 0)) continue
    for (const nutrient of part.nutrients) {
      const add = scaledAmount(part.amount, part.measure, part.basis, nutrient.amount)
      if (!(add > 0)) continue
      const current = totals.get(nutrient.id)
      if (current) {
        current.amount += add
      } else {
        totals.set(nutrient.id, {
          id: nutrient.id,
          name: nutrient.name,
          unit: nutrient.unit,
          amount: add,
        })
      }
    }
  }

  return [...totals.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** What one base of this composition is, in plain language. */
export function compositionBaseHint(measure: Measure, basis: Basis): string {
  if (measure === 'unit') return 'These amounts together are one unit of this food.'
  if (measure === 'g' && basis === 'per_kg') return 'These amounts together are one kilogram of this food.'
  if (measure === 'ml') return 'These amounts together are 100 ml of this food.'
  return 'These amounts together are 100 g of this food.'
}

/**
 * Parts to save. Blank amounts are left out. A filled amount must be greater
 * than zero, and at least two foods are required.
 */
export function compositionPartsFromAmounts(
  foods: { id: string; name: string }[],
  amounts: Record<string, string>,
): { food_id: string; amount: number }[] {
  const parts: { food_id: string; amount: number }[] = []
  for (const food of foods) {
    const raw = amounts[food.id]?.trim() ?? ''
    if (!raw) continue
    const amount = Number(raw)
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error(`${food.name} needs an amount greater than zero`)
    }
    parts.push({ food_id: food.id, amount })
  }
  if (parts.length < 2) {
    throw new Error('A composition needs at least two foods')
  }
  return parts
}

export function foodDetail(
  food: NutritionFood & { is_other?: boolean; parts?: FoodPartView[] },
): {
  subtitle: string
  nutrientRows: { key: string; label: string; value: string }[]
  partRows: { key: string; label: string; value: string }[]
} {
  const parts = [...(food.parts ?? [])].sort((a, b) => a.name.localeCompare(b.name))
  return {
    subtitle: basisName(food.measure, food.basis, food.is_other),
    nutrientRows: food.nutrients
      .filter((row) => row.amount > 0)
      .map((row) => ({
        key: row.nutrient.id,
        label: row.nutrient.name,
        value: `${formatAmount(row.amount)} ${row.nutrient.unit}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
    partRows: parts.map((part) => ({
      key: part.id,
      label: part.name,
      value: `${formatAmount(part.amount)} ${measureName(part.measure)}`,
    })),
  }
}
