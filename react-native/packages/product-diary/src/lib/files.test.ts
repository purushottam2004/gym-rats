import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { addFileUrls, filePaths, removeFileUrls } from './files.ts'

const stored = '<p><img data-diary-file="u/1/cat.png" alt="cat"><a data-diary-file="u/2/a.pdf">a</a></p>'
const urls = { 'u/1/cat.png': 'https://x/cat?a=1&b=2', 'u/2/a.pdf': 'https://x/a' }

describe('note files', () => {
  it('lists each stored path once', () => {
    assert.deepEqual(filePaths(stored + stored), ['u/1/cat.png', 'u/2/a.pdf'])
  })

  it('adds addresses for display and takes them out again for saving', () => {
    const shown = addFileUrls(stored, urls)
    assert.ok(shown.includes('src="https://x/cat?a=1&amp;b=2"'))
    assert.ok(shown.includes('href="https://x/a"'))
    assert.equal(removeFileUrls(shown), stored)
  })

  it('leaves ordinary images alone', () => {
    const html = '<img src="https://example.com/a.png">'
    assert.equal(removeFileUrls(addFileUrls(html, urls)), html)
  })
})
