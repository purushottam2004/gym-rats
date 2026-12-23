import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createSaver, type NoteChanges, type SaveResult } from './saver.ts'

function fake(results: SaveResult[] = []) {
  const calls: { changes: NoteChanges; version: string }[] = []
  let version = 1
  const saver = createSaver({
    version: 'v0',
    delayMs: 1,
    onStatus: () => {},
    save: async (changes, sent) => {
      calls.push({ changes, version: sent })
      await new Promise((done) => setTimeout(done, 5))
      return results.shift() ?? { updatedAt: `v${version++}` }
    },
  })
  return { saver, calls }
}

describe('note saver', () => {
  it('merges quick edits into one save', async () => {
    const { saver, calls } = fake()
    saver.queue({ title: 'a' })
    saver.queue({ html: 'b' })
    assert.equal(await saver.flush(), true)
    assert.deepEqual(calls, [{ changes: { title: 'a', html: 'b' }, version: 'v0' }])
  })

  it('sends the next save on the version the last one wrote', async () => {
    const { saver, calls } = fake()
    saver.queue({ html: '1' })
    const first = saver.flush()
    await new Promise((done) => setTimeout(done, 1))
    saver.queue({ html: '2' })
    await saver.flush()
    await first
    assert.deepEqual(
      calls.map((call) => call.version),
      ['v0', 'v1'],
    )
  })

  it('keeps unsaved text after a failure or a change elsewhere', async () => {
    const { saver, calls } = fake([{ error: 'offline' }, { conflict: true }])
    saver.queue({ html: 'mine' })
    assert.equal(await saver.flush(), false)
    assert.equal(await saver.flush(), false)
    assert.equal(saver.hasPending(), true)
    assert.equal(await saver.flush(), true)
    assert.deepEqual(calls.at(-1)?.changes, { html: 'mine' })
  })

  it('does not bring back dropped changes', async () => {
    const { saver } = fake([{ error: 'offline' }])
    saver.queue({ html: 'gone' })
    const failing = saver.flush()
    await new Promise((done) => setTimeout(done, 1))
    saver.drop()
    await failing
    assert.equal(saver.hasPending(), false)
  })
})
