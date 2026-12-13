import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEFAULT_LIFT_LOAD_STEP,
  formatLoadKg,
  liftLoadStepFor,
  parseLiftLoadSteps,
  stepLoadKg,
  withLiftLoadStep,
} from './liftLoadStep.ts'

describe('liftLoadStep', () => {
  it('defaults missing lifts to 2.5', () => {
    assert.equal(liftLoadStepFor({}, 'lift-a'), DEFAULT_LIFT_LOAD_STEP)
    assert.equal(liftLoadStepFor({ 'lift-a': 5 }, 'lift-b'), 2.5)
  })

  it('parses valid steps and ignores junk', () => {
    const parsed = parseLiftLoadSteps(
      JSON.stringify({
        a: 2.5,
        b: 5,
        c: 10,
        d: '2.5',
      }),
    )
    assert.deepEqual(parsed, { a: 2.5, b: 5 })
    assert.deepEqual(parseLiftLoadSteps('nope'), {})
    assert.deepEqual(parseLiftLoadSteps(null), {})
  })

  it('updates one lift without dropping others', () => {
    const next = withLiftLoadStep({ a: 5 }, 'b', 2.5)
    assert.deepEqual(next, { a: 5, b: 2.5 })
  })

  it('steps kg by delta and floors at 0', () => {
    assert.equal(stepLoadKg(0, 2.5), 2.5)
    assert.equal(stepLoadKg(2.5, 2.5), 5)
    assert.equal(stepLoadKg(5, -5), 0)
    assert.equal(stepLoadKg(0, -2.5), 0)
    assert.equal(stepLoadKg(7.5, 2.5), 10)
  })

  it('formats kg for display', () => {
    assert.equal(formatLoadKg(0), '0')
    assert.equal(formatLoadKg(10), '10')
    assert.equal(formatLoadKg(7.5), '7.5')
    assert.equal(formatLoadKg(2.5000001), '2.5')
  })
})
