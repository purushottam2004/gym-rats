import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_CARDIO, cardioDefaults, cardioText, isCardio } from './liftProgress.ts'

test('only the treadmill is cardio', () => {
  assert.equal(isCardio('Treadmill'), true)
  assert.equal(isCardio('Low row'), false)
})

test('defaults come from today, then last time, then the usual walk', () => {
  const today = [{ attempt: 1, minutes: 5, speed: 5, incline: 2 }]
  const prior = [{ attempt: 1, minutes: 20, speed: 3, incline: 6 }]
  assert.equal(cardioText(cardioDefaults(2, today, prior)), '5 min · speed 5 · incline 2')
  assert.equal(cardioDefaults(1, [], prior).minutes, 20)
  assert.deepEqual(cardioDefaults(1, [], [{ attempt: 1 }]), DEFAULT_CARDIO)
})
