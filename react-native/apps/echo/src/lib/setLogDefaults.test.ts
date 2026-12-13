import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { setLogDefaults } from './setLogDefaults.ts'

describe('setLogDefaults', () => {
  it('uses the latest earlier set today', () => {
    const today = [
      { attempt: 1, reps: 8, load_kg: 40, created_at: '2026-12-01T10:00:00Z' },
      { attempt: 2, reps: 6, load_kg: 45, created_at: '2026-12-01T10:01:00Z' },
      { attempt: 3, reps: 5, load_kg: 50, created_at: '2026-12-01T10:02:00Z' },
    ]
    assert.deepEqual(setLogDefaults(4, today, null), { reps: 5, loadKg: 50 })
    assert.deepEqual(setLogDefaults(3, today, null), { reps: 6, loadKg: 45 })
    assert.deepEqual(setLogDefaults(2, today, null), { reps: 8, loadKg: 40 })
  })

  it('falls back to the first set on the nearest earlier day when today is empty', () => {
    const prior = [
      { attempt: 2, reps: 4, load_kg: 60, created_at: '2026-11-30T10:01:00Z' },
      { attempt: 1, reps: 10, load_kg: 55, created_at: '2026-11-30T10:00:00Z' },
    ]
    assert.deepEqual(setLogDefaults(1, [], prior), { reps: 10, loadKg: 55 })
  })

  it('does not use prior day when today already has sets but none earlier than selected', () => {
    const today = [{ attempt: 2, reps: 6, load_kg: 45, created_at: '2026-12-01T10:01:00Z' }]
    const prior = [{ attempt: 1, reps: 10, load_kg: 55, created_at: '2026-11-30T10:00:00Z' }]
    assert.deepEqual(setLogDefaults(1, today, prior), { reps: 0, loadKg: 0 })
  })

  it('returns zeros with no history', () => {
    assert.deepEqual(setLogDefaults(1, [], null), { reps: 0, loadKg: 0 })
    assert.deepEqual(setLogDefaults(1, [], []), { reps: 0, loadKg: 0 })
  })
})
