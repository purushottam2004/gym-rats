import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { liftProgress, newRecord, setsText, type HistorySet } from './liftProgress.ts'

const set = (day: string, loadKg: number, reps: number, attempt = 1): HistorySet => ({
  id: `${day}-${attempt}`,
  liftId: 'l',
  day,
  attempt,
  reps,
  loadKg,
  createdAt: `${day}T10:0${attempt}:00Z`,
})

describe('liftProgress', () => {
  it('has nothing to show without sets', () => {
    assert.equal(liftProgress([]), null)
  })

  it('sees more reps at the same weight as progress', () => {
    const progress = liftProgress([set('2026-01-04', 15, 12), set('2026-01-01', 10, 10), set('2026-01-01', 15, 8, 2)])!
    assert.deepEqual(progress.sessions.map((s) => [s.day, s.record]), [['2026-01-04', true], ['2026-01-01', false]])
    assert.equal(progress.best.reps, 12)
    assert.equal(progress.change, 11)
  })

  it('writes a shared weight once', () => {
    const sets = [set('d', 15, 12), set('d', 15, 9), set('d', 12.5, 9)]
    assert.equal(setsText(sets), '15 kg × 12, 9 · 12.5 kg × 9')
  })

  it('counts reps for lifts without weight', () => {
    const progress = liftProgress([set('2026-01-01', 0, 10), set('2026-01-02', 0, 15)])!
    assert.equal(progress.change, 50)
  })

  it('treats less help as better on assisted lifts', () => {
    const progress = liftProgress([set('2026-01-01', 30, 8), set('2026-01-02', 20, 8)], true)!
    assert.equal(progress.best.loadKg, 20)
    assert.equal(progress.change, null)
  })

  it('announces a record only when there is something to beat', () => {
    const next = set('2026-01-02', 15, 13)
    assert.equal(newRecord([], next, false), null)
    assert.equal(newRecord([set('2026-01-01', 15, 12)], next, false), 'New record: 15 kg × 13')
    assert.equal(newRecord([set('2026-01-01', 20, 5)], next, false), null)
  })
})
