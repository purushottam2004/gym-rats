import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  NUTRIENT_REMINDER_MUTE_STORAGE_KEY,
  isNutrientReminderMutedOnDay,
  loadNutrientReminderMuteByDay,
  parseNutrientReminderMuteByDay,
  pruneNutrientReminderMutesBefore,
  saveNutrientReminderMuteByDay,
  setNutrientReminderMutedOnDay,
} from './nutrientReminderMute.ts'

describe('parseNutrientReminderMuteByDay', () => {
  it('returns empty for null / invalid', () => {
    assert.deepEqual(parseNutrientReminderMuteByDay(null), {})
    assert.deepEqual(parseNutrientReminderMuteByDay(''), {})
    assert.deepEqual(parseNutrientReminderMuteByDay('not-json'), {})
    assert.deepEqual(parseNutrientReminderMuteByDay('[]'), {})
  })

  it('keeps ISO days and string nutrient ids', () => {
    const parsed = parseNutrientReminderMuteByDay(
      JSON.stringify({
        '2026-11-28': ['n1', 'n1', 'n2'],
        bad: ['n3'],
        '2026-11-29': [1, 'n4', null],
      }),
    )
    assert.deepEqual(parsed, {
      '2026-11-28': ['n1', 'n2'],
      '2026-11-29': ['n4'],
    })
  })
})

describe('setNutrientReminderMutedOnDay / isNutrientReminderMutedOnDay', () => {
  it('toggles without mutating the original map', () => {
    const empty = {}
    const muted = setNutrientReminderMutedOnDay(empty, 'n1', '2026-11-28', true)
    assert.deepEqual(empty, {})
    assert.equal(isNutrientReminderMutedOnDay(muted, 'n1', '2026-11-28'), true)
    assert.equal(isNutrientReminderMutedOnDay(muted, 'n1', '2026-11-29'), false)

    const cleared = setNutrientReminderMutedOnDay(muted, 'n1', '2026-11-28', false)
    assert.equal(isNutrientReminderMutedOnDay(cleared, 'n1', '2026-11-28'), false)
    assert.equal(Object.prototype.hasOwnProperty.call(cleared, '2026-11-28'), false)
  })
})

describe('pruneNutrientReminderMutesBefore', () => {
  it('drops days before the keep-from day', () => {
    const pruned = pruneNutrientReminderMutesBefore(
      {
        '2026-11-26': ['n1'],
        '2026-11-27': ['n2'],
        '2026-11-28': ['n3'],
      },
      '2026-11-27',
    )
    assert.deepEqual(pruned, {
      '2026-11-27': ['n2'],
      '2026-11-28': ['n3'],
    })
  })
})

describe('load / save NutrientReminderMuteByDay', () => {
  it('round-trips through mock storage', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
    }
    const map = setNutrientReminderMutedOnDay({}, 'n1', '2026-11-28', true)
    saveNutrientReminderMuteByDay(map, storage)
    assert.ok(store.get(NUTRIENT_REMINDER_MUTE_STORAGE_KEY))
    assert.deepEqual(loadNutrientReminderMuteByDay(storage), map)
  })
})
