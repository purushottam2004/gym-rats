import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { authParamsFromUrl } from './authRedirect.ts'

describe('authParamsFromUrl', () => {
  it('reads PKCE code from the query string', () => {
    assert.deepEqual(authParamsFromUrl('blankslate://reset-password?code=abc123'), {
      code: 'abc123',
      token_hash: undefined,
      type: undefined,
      access_token: undefined,
      refresh_token: undefined,
    })
  })

  it('reads recovery tokens from the hash', () => {
    assert.deepEqual(
      authParamsFromUrl(
        'https://example.com/reset-password#access_token=at&refresh_token=rt&type=recovery',
      ),
      {
        code: undefined,
        token_hash: undefined,
        type: 'recovery',
        access_token: 'at',
        refresh_token: 'rt',
      },
    )
  })

  it('reads token_hash recovery from the query string', () => {
    assert.deepEqual(
      authParamsFromUrl('threads://reset-password?token_hash=th&type=recovery'),
      {
        code: undefined,
        token_hash: 'th',
        type: 'recovery',
        access_token: undefined,
        refresh_token: undefined,
      },
    )
  })
})
