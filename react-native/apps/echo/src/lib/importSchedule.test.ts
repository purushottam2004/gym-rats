import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { liftIdsToMerge, mergeLiftLists } from './importSchedule.ts'
import type { Lift } from './gym.ts'

function lift(id: string, name: string): Lift {
  return { id, name, muscle_id: null, image_path: null }
}

describe('mergeLiftLists', () => {
  it('keeps primary order and appends only new lifts', () => {
    const a = lift('a', 'A')
    const b = lift('b', 'B')
    const c = lift('c', 'C')
    assert.deepEqual(
      mergeLiftLists([a, b], [b, c]).map((row) => row.id),
      ['a', 'b', 'c'],
    )
  })
})

describe('liftIdsToMerge', () => {
  it('skips ids already on the destination', () => {
    assert.deepEqual(liftIdsToMerge(['a', 'b'], ['b', 'c', 'c', 'd']), ['c', 'd'])
  })

  it('returns empty when everything already exists', () => {
    assert.deepEqual(liftIdsToMerge(['a'], ['a']), [])
  })
})
