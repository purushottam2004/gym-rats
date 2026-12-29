import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { describe, it } from 'node:test'
import { allLiftGuides, liftGuide, liftViewKey } from './liftGuide.ts'

describe('liftGuide', () => {
  it('has a main muscle, with no muscle both main and helper', () => {
    for (const [id, guide] of allLiftGuides()) {
      assert.ok(guide.main.length > 0, id)
      assert.equal(guide.helpers.some((muscle) => guide.main.includes(muscle)), false, id)
    }
  })

  it('has a rendered 3D view for every guide', () => {
    for (const [id, guide] of allLiftGuides()) {
      const file = new URL(`../../assets/anatomy/${liftViewKey(guide)}.jpg`, import.meta.url)
      assert.ok(existsSync(file), `${id}: ${liftViewKey(guide)}.jpg is missing`)
    }
  })

  it('returns null for a lift added later', () => {
    assert.equal(liftGuide('not-a-lift'), null)
  })

  it('names a view the same whatever the muscle order', () => {
    assert.equal(
      liftViewKey({ main: ['chest'], helpers: ['triceps', 'shoulders'] }),
      'chest--shoulders-triceps',
    )
  })
})
