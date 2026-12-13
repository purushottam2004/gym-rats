import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  compositionBaseHint,
  compositionPartsFromAmounts,
  foodDetail,
  nutrientsFromParts,
} from './composition.ts'

const milk = {
  amount: 250,
  measure: 'ml' as const,
  basis: 'per_100' as const,
  nutrients: [
    { id: 'energy', name: 'Energy', unit: 'kcal', amount: 120 },
    { id: 'calcium', name: 'Calcium', unit: 'mg', amount: 40 },
  ],
}

const eggs = {
  amount: 2,
  measure: 'unit' as const,
  basis: 'per_100' as const,
  nutrients: [{ id: 'protein', name: 'Protein', unit: 'g', amount: 6 }],
}

const oats = {
  amount: 50,
  measure: 'g' as const,
  basis: 'per_100' as const,
  nutrients: [
    { id: 'protein', name: 'Protein', unit: 'g', amount: 12 },
    { id: 'energy', name: 'Energy', unit: 'kcal', amount: 380 },
  ],
}

describe('nutrientsFromParts', () => {
  it('scales each part by its own measure and base, then sums', () => {
    const lines = nutrientsFromParts([milk, eggs, oats])
    assert.deepEqual(
      lines.map((line) => ({ name: line.name, amount: line.amount })),
      [
        { name: 'Calcium', amount: 100 },
        { name: 'Energy', amount: 490 },
        { name: 'Protein', amount: 18 },
      ],
    )
  })

  it('scales a per-kilogram part against 1000 g', () => {
    const lines = nutrientsFromParts([
      {
        amount: 500,
        measure: 'g',
        basis: 'per_kg',
        nutrients: [{ id: 'protein', name: 'Protein', unit: 'g', amount: 100 }],
      },
    ])
    assert.equal(lines[0]?.amount, 50)
  })

  it('drops a zero contribution', () => {
    const lines = nutrientsFromParts([
      {
        amount: 1,
        measure: 'unit',
        basis: 'per_100',
        nutrients: [{ id: 'protein', name: 'Protein', unit: 'g', amount: 0 }],
      },
    ])
    assert.deepEqual(lines, [])
  })
})

describe('compositionBaseHint', () => {
  it('names the base the part amounts fill', () => {
    assert.equal(compositionBaseHint('unit', 'per_100'), 'These amounts together are one unit of this food.')
    assert.equal(compositionBaseHint('g', 'per_100'), 'These amounts together are 100 g of this food.')
    assert.equal(compositionBaseHint('g', 'per_kg'), 'These amounts together are one kilogram of this food.')
    assert.equal(compositionBaseHint('ml', 'per_100'), 'These amounts together are 100 ml of this food.')
  })
})

describe('compositionPartsFromAmounts', () => {
  const foods = [
    { id: 'milk', name: 'Milk' },
    { id: 'oats', name: 'Oats' },
  ]

  it('keeps filled amounts and requires two foods', () => {
    assert.deepEqual(compositionPartsFromAmounts(foods, { milk: '200', oats: '40' }), [
      { food_id: 'milk', amount: 200 },
      { food_id: 'oats', amount: 40 },
    ])
  })

  it('ignores blanks', () => {
    assert.throws(
      () => compositionPartsFromAmounts(foods, { milk: '200', oats: '  ' }),
      /at least two foods/,
    )
  })

  it('rejects an amount that is not greater than zero', () => {
    assert.throws(
      () => compositionPartsFromAmounts(foods, { milk: '0', oats: '40' }),
      /Milk needs an amount greater than zero/,
    )
  })
})

describe('foodDetail', () => {
  it('lists nutrients and the parts that stay on the food', () => {
    const detail = foodDetail({
      name: 'Shake',
      measure: 'unit',
      basis: 'per_100',
      nutrients: [{ amount: 20, nutrient: { id: 'protein', name: 'Protein', unit: 'g' } }],
      parts: [
        { id: 'oats', name: 'Oats', measure: 'g', amount: 40 },
        { id: 'milk', name: 'Milk', measure: 'ml', amount: 200 },
      ],
    })
    assert.equal(detail.subtitle, 'Per Unit')
    assert.deepEqual(detail.nutrientRows, [{ key: 'protein', label: 'Protein', value: '20 g' }])
    assert.deepEqual(detail.partRows, [
      { key: 'milk', label: 'Milk', value: '200 ml' },
      { key: 'oats', label: 'Oats', value: '40 g' },
    ])
  })
})
