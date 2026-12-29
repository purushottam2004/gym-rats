import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  deleteSetOffline,
  pendingDeletes,
  pendingSets,
  queueLift,
  saveCatalog,
  savedCatalog,
  sendPendingDeletes,
  sendPendingLifts,
  queueSet,
  saveHistory,
  saveDay,
  saveWeekday,
  savedDay,
  savedPriorSets,
  savePriorSets,
  sendPendingSets,
  withPendingSets,
  type PendingSet,
} from './offlineSets.ts'

function memoryStore() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

const lift = { id: 'l1', name: 'Squat', muscle_id: null, image_path: null }
const item = (id: string, extra: Partial<PendingSet> = {}): PendingSet => ({
  id,
  userId: 'u1',
  liftId: 'l1',
  day: '2026-01-02',
  attempt: 1,
  reps: 8,
  loadKg: 40,
  createdAt: '2026-01-02T10:00:00Z',
  ...extra,
})

describe('offlineSets', () => {
  it('knows last time from the saved history, without asking the server', () => {
    const store = memoryStore()
    const row = { liftId: 'l1', attempt: 1, createdAt: '2026-01-01T10:00:00Z' }
    saveHistory(store, 'u1', [
      { ...row, id: 'a', day: '2025-12-20', reps: 5, loadKg: 20 },
      { ...row, id: 'b', day: '2026-01-01', reps: 9, loadKg: 30 },
    ])
    const prior = savedPriorSets(store, 'u1', 'l1', '2026-01-02')
    assert.deepEqual(prior.map((set) => [set.reps, set.load_kg]), [[9, 30]])
  })

  it('falls back to the weekly plan for a day never opened online', () => {
    const store = memoryStore()
    assert.equal(savedDay(store, 'u1', '2026-01-02', 5), null)
    saveWeekday(store, 'u1', 5, [lift])
    assert.deepEqual(savedDay(store, 'u1', '2026-01-02', 5), { sets: [], planned: [lift] })
  })

  it('shows unsent sets on their lift, only for that user and day', () => {
    const queue = [item('a'), item('b', { userId: 'u2' }), item('c', { day: '2026-01-03' })]
    const rows = withPendingSets({ sets: [], planned: [lift] }, queue, 'u1', '2026-01-02')
    assert.deepEqual(rows.map((row) => [row.id, row.lift.name, row.pending]), [['a', 'Squat', 'waiting']])
  })

  it('keeps sets while offline and sends them in order later', async () => {
    const store = memoryStore()
    saveDay(store, 'u1', '2026-01-02', { sets: [], planned: [lift] })
    queueSet(store, item('a'))
    queueSet(store, item('b'))
    await sendPendingSets(store, 'u1', async () => ({ ok: false, offline: true, message: 'x' }))
    assert.equal(pendingSets(store).length, 2)

    const order: string[] = []
    const sent = await sendPendingSets(
      store,
      'u1',
      async (row) => {
        order.push(row.id)
        return { ok: true }
      },
    )
    assert.equal(sent, 2)
    assert.deepEqual(order, ['a', 'b'])
    assert.equal(pendingSets(store).length, 0)
    assert.equal(savedDay(store, 'u1', '2026-01-02', 5)?.sets.length, 2)
  })

  it('keeps a refused set with the reason and carries on', async () => {
    const store = memoryStore()
    queueSet(store, item('a'))
    queueSet(store, item('b'))
    await sendPendingSets(
      store,
      'u1',
      async (row) => (row.id === 'a' ? { ok: false, offline: false, message: 'refused' } : { ok: true }),
    )
    assert.deepEqual(pendingSets(store).map((row) => [row.id, row.error]), [['a', 'refused']])
  })

  it('hides a deleted set and keeps the delete until the server has it', async () => {
    const store = memoryStore()
    const set = { id: 's', attempt: 1, reps: 8, load_kg: 40, logged_on: '2026-01-02', created_at: '', lift }
    saveDay(store, 'u1', '2026-01-02', { sets: [set], planned: [lift] })
    deleteSetOffline(store, { id: 's', userId: 'u1', day: '2026-01-02' })
    const shown = () =>
      withPendingSets(savedDay(store, 'u1', '2026-01-02', 5)!, pendingSets(store), 'u1', '2026-01-02', pendingDeletes(store))
    assert.equal(shown().length, 0)
    await sendPendingDeletes(store, 'u1', async () => ({ ok: false, offline: true, message: 'x' }))
    assert.equal(pendingDeletes(store).length, 1)
    await sendPendingDeletes(store, 'u1', async () => ({ ok: true }))
    assert.equal(pendingDeletes(store).length, 0)
    assert.equal(shown().length, 0)
  })

  it('lists a lift added offline and refuses a repeated name', () => {
    const store = memoryStore()
    saveCatalog(store, { lifts: [lift] })
    queueLift(store, { id: 'n', userId: 'u1', name: 'Lunge', muscleId: null })
    assert.deepEqual(savedCatalog(store).lifts.map((row) => row.name), ['Lunge', 'Squat'])
    assert.throws(() => queueLift(store, { id: 'm', userId: 'u1', name: ' squat ', muscleId: null }), /duplicate/)
  })

  it('moves waiting sets to the existing lift when someone else added the name', async () => {
    const store = memoryStore()
    queueLift(store, { id: 'n', userId: 'u1', name: 'Lunge', muscleId: null })
    queueSet(store, item('a', { liftId: 'n' }))
    await sendPendingLifts(store, 'u1', async () => ({ ok: true, liftId: 'server-lunge' }))
    assert.equal(pendingSets(store)[0]?.liftId, 'server-lunge')
    assert.equal(savedCatalog(store).lifts.length, 0)
  })

  it('offers last time only from before the day', () => {
    const store = memoryStore()
    const set = { id: 's', attempt: 1, reps: 8, load_kg: 40, logged_on: '2026-01-02', created_at: '', lift }
    savePriorSets(store, 'u1', 'l1', [set])
    assert.equal(savedPriorSets(store, 'u1', 'l1', '2026-01-03').length, 1)
    assert.equal(savedPriorSets(store, 'u1', 'l1', '2026-01-02').length, 0)
  })
})
