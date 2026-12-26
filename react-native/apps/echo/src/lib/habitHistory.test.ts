import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { habitHistory, type HabitDayCount } from './habitSchedule.ts'

const log = (logged_on: string, count = 1): HabitDayCount => ({
  habit_id: 'h',
  logged_on,
  count,
  completed_at: null,
})

/** Mon, Wed, Fri. 2026-12-07 is a Monday. */
const mwf = { id: 'h', recurrence: 'per_day' as const, frequency: 1, weekdays: [1, 3, 5] as const }

function statusOn(history: ReturnType<typeof habitHistory>, date: string) {
  for (const month of history.months) {
    for (const week of month.weeks) {
      const day = week.days.find((cell) => cell?.date === date)
      if (day) return day.status
    }
  }
  return undefined
}

describe('habitHistory', () => {
  it('counts scheduled days only, so rest days do not break a streak', () => {
    const history = habitHistory({
      habit: { ...mwf, weekdays: [...mwf.weekdays] },
      counts: [log('2026-12-07'), log('2026-12-09'), log('2026-12-11'), log('2026-12-14')],
      createdOn: '2026-12-07',
      today: '2026-12-16',
    })
    assert.deepEqual(history.best, { length: 4, from: '2026-12-07', to: '2026-12-14' })
    // Today (Wed) is still open.
    assert.equal(history.current, 4)
    assert.equal(statusOn(history, '2026-12-08'), 'rest')
    assert.equal(statusOn(history, '2026-12-16'), 'pending')
    assert.equal(statusOn(history, '2026-12-17'), 'outside')
  })

  it('breaks on a missed scheduled day and on a half-done one', () => {
    const history = habitHistory({
      habit: { ...mwf, weekdays: [...mwf.weekdays], frequency: 2 },
      counts: [log('2026-12-07', 2), log('2026-12-09', 2), log('2026-12-11', 1), log('2026-12-16', 2)],
      createdOn: '2026-12-07',
      today: '2026-12-16',
    })
    assert.equal(history.best.length, 2)
    assert.equal(history.current, 1)
    assert.equal(history.doneDays, 3)
    assert.equal(statusOn(history, '2026-12-11'), 'partial')
    assert.equal(statusOn(history, '2026-12-14'), 'missed')
  })

  it('counts weeks for a weekly habit and leaves the current week open', () => {
    const history = habitHistory({
      habit: { id: 'h', recurrence: 'per_week', frequency: 2, weekdays: [] },
      counts: [log('2026-11-24'), log('2026-11-26'), log('2026-11-30'), log('2026-12-02'), log('2026-12-08')],
      createdOn: '2026-11-23',
      today: '2026-12-09',
    })
    assert.equal(history.unit, 'week')
    assert.equal(history.best.length, 2)
    assert.equal(history.current, 2)
    assert.deepEqual(
      history.months.map((month) => month.key),
      ['2026-12', '2026-11'],
    )
    // Nov 30 – Dec 6 is marked once, on the December card.
    const marks = history.months.map((month) => month.weeks.filter((week) => week.met).length)
    assert.deepEqual(marks, [1, 1])
  })

  it('starts from a day logged before the habit was created', () => {
    const history = habitHistory({
      habit: { ...mwf, weekdays: [...mwf.weekdays] },
      counts: [log('2026-10-30')],
      createdOn: '2026-12-01',
      today: '2026-12-01',
    })
    assert.deepEqual(
      history.months.map((month) => month.key),
      ['2026-12', '2026-11', '2026-10'],
    )
    assert.equal(history.best.length, 1)
    assert.equal(history.current, 0)
  })
})
