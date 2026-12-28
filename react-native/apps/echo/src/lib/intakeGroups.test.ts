import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { groupIntakes, intakeDeleteMessage } from './intakeGroups.ts'
import type { Measure } from './measure.ts'
import { nutrientContributions, summarizeNutrition } from './nutrition.ts'

function intake(
  id: string,
  foodId: string,
  name: string,
  amount: number,
  measure: Measure = 'unit',
  isOther = false,
) {
  return {
    id,
    amount,
    logged_on: '2026-12-28',
    source_habit_id: null as string | null,
    source_habit_name: null as string | null,
    food: {
      id: foodId,
      name,
      measure,
      basis: 'per_100' as const,
      is_other: isOther,
      nutrients: [{ amount: 6, nutrient: { id: 'protein', name: 'Protein', unit: 'g' } }],
    },
  }
}

describe('groupIntakes', () => {
  it('combines repeated foods in first-seen order without changing stored intakes', () => {
    const rows = [
      intake('1', 'eggs', 'Eggs', 1),
      intake('2', 'banana', 'Banana', 1),
      intake('3', 'eggs', 'Eggs', 2),
      intake('4', 'banana', 'Banana', 1),
      intake('5', 'water', 'Water', 250, 'ml'),
      intake('6', 'water', 'Water', 750, 'ml'),
    ]
    const original = structuredClone(rows)
    const groups = groupIntakes(rows)

    assert.deepEqual(
      groups.map((group) => [group.first.food.name, group.amount, group.intakes.map((row) => row.id)]),
      [
        ['Eggs', 3, ['1', '3']],
        ['Banana', 2, ['2', '4']],
        ['Water', 1000, ['5', '6']],
      ],
    )
    assert.deepEqual(rows, original)
    assert.deepEqual(groupIntakes([]), [])
  })

  it('keeps distinct foods, measures, days, and one-off foods separate', () => {
    const rows = [
      intake('1', 'eggs', 'Eggs', 1),
      intake('2', 'other-eggs', 'Eggs', 1),
      intake('3', 'eggs', 'Eggs', 50, 'g'),
      { ...intake('4', 'eggs', 'Eggs', 1), logged_on: '2026-12-27' },
      intake('5', 'meal-1', 'Meal', 1, 'unit', true),
      intake('6', 'meal-2', 'Meal', 1, 'unit', true),
    ]
    assert.equal(groupIntakes(rows).length, rows.length)
  })

  it('adds fractional amounts without floating-point artifacts', () => {
    const groups = groupIntakes([
      intake('1', 'eggs', 'Eggs', 0.1),
      intake('2', 'eggs', 'Eggs', 0.2),
    ])
    assert.equal(groups[0].amount, 0.3)
  })
})

describe('combined nutrient contributions', () => {
  it('combines repeated foods and preserves daily nutrition totals', () => {
    const rows = [
      intake('1', 'eggs', 'Eggs', 1),
      intake('2', 'banana', 'Banana', 1),
      intake('3', 'eggs', 'Eggs', 2),
    ]
    assert.deepEqual(
      nutrientContributions(rows, 'protein').map(({ foodName, amount, total }) => ({
        foodName,
        amount,
        total,
      })),
      [
        { foodName: 'Eggs', amount: 3, total: 18 },
        { foodName: 'Banana', amount: 1, total: 6 },
      ],
    )
    assert.equal(summarizeNutrition(rows)[0].total, 24)
  })
})

describe('intakeDeleteMessage', () => {
  it('describes single and combined deletions and their habit effects', () => {
    const manual = intake('1', 'eggs', 'Eggs', 1)
    const habit = {
      ...intake('2', 'eggs', 'Eggs', 1),
      source_habit_id: 'habit',
      source_habit_name: 'Breakfast',
    }
    assert.equal(intakeDeleteMessage([manual]), "Remove Eggs from this day's log?")
    assert.equal(
      intakeDeleteMessage([habit]),
      "Remove Eggs from this day's log?\n\nBreakfast habit will also be reduced by 1",
    )
    assert.equal(
      intakeDeleteMessage([manual, habit, { ...habit, id: '3' }]),
      "Remove all Eggs (3 Unit) from this day's log?\n\nBreakfast habit will also be reduced by 2",
    )
  })
})
