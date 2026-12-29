import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseStoredSession } from './storedSession.ts'

describe('parseStoredSession', () => {
  it('reads a complete session', () => {
    const raw = JSON.stringify({ access_token: 'a', refresh_token: 'r', user: { id: 'u' } })
    assert.ok(parseStoredSession(raw))
  })

  it('ignores missing or broken values', () => {
    assert.equal(parseStoredSession(null), null)
    assert.equal(parseStoredSession('nope'), null)
    assert.equal(parseStoredSession(JSON.stringify({ access_token: 'a' })), null)
  })
})
