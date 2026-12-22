import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  editorDocument,
  isWebLink,
  noteDocument,
  noteIdFromHref,
  unlinkedChildren,
} from './model.ts'

const id = '0f8fad5b-d9cb-469f-a165-70867728950e'
const colors = { page: '#fff', ink: '#000', muted: '#666', line: '#ddd', card: '#fafafa' }

describe('note links', () => {
  it('reads the id from a note link', () => {
    assert.equal(noteIdFromHref(`diary-note:${id}`), id)
  })

  it('rejects anything that is not a note id', () => {
    assert.equal(noteIdFromHref('diary-note:../profile'), null)
    assert.equal(noteIdFromHref('https://example.com'), null)
  })

  it('only treats web and mail addresses as external links', () => {
    assert.equal(isWebLink('https://example.com'), true)
    assert.equal(isWebLink('javascript:alert(1)'), false)
  })
})

describe('noteDocument', () => {
  it('wraps the body and blocks scripts by policy', () => {
    const page = noteDocument('<h1>Hi</h1>', colors)
    assert.ok(page.includes('<body><h1>Hi</h1></body>'))
    assert.ok(page.includes("default-src 'none'"))
    assert.ok(!page.includes('script-src'))
  })
})

describe('editorDocument', () => {
  it('lets only the marked script run', () => {
    const page = editorDocument('<p>x</p>', colors, 'go()', 'abc')
    assert.ok(page.includes("script-src 'nonce-abc'"))
    assert.ok(page.includes('<script nonce="abc">go()</script>'))
    assert.ok(page.includes('<body contenteditable="true"><p>x</p></body>'))
    assert.ok(page.indexOf('<script') < page.indexOf('<body'))
  })
})

describe('unlinkedChildren', () => {
  it('leaves out children the body already links to', () => {
    const children = [{ id, title: 'A' }, { id: 'b', title: 'B' }]
    assert.deepEqual(unlinkedChildren(`<a href="diary-note:${id}">A</a>`, children), [children[1]])
  })
})
