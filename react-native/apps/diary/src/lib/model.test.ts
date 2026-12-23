import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseEditorMessage } from './editor.ts'
import {
  editorDocument,
  imageHtml,
  isWebLink,
  noteIdFromHref,
  noteLinkHtml,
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

  it('writes a link and an image with their text escaped', () => {
    assert.equal(noteLinkHtml({ id, title: 'A <b> & "c"' }), `<a href="diary-note:${id}">A &lt;b&gt; &amp; &quot;c&quot;</a>&nbsp;`)
    assert.equal(imageHtml('u/a.jpg', 'https://x/a?t=1&u=2'), '<img data-diary-file="u/a.jpg" src="https://x/a?t=1&amp;u=2">')
  })
})

describe('editorDocument', () => {
  const content = {
    title: 'T',
    body: '</script><script>alert(1)</script></div>',
    subpages: [],
    canRename: true,
    focusTitle: false,
  }

  it('lets only the marked script run', () => {
    const page = editorDocument(content, colors, 'go()', 'abc')
    assert.ok(page.includes("script-src 'nonce-abc'"))
    assert.ok(page.includes('<script nonce="abc">'))
  })

  it('keeps note text from closing the script or the editable box', () => {
    const page = editorDocument(content, colors, 'go()', 'abc')
    assert.equal(page.match(/<\/script>/g)?.length, 1)
    assert.ok(!page.includes('<script>alert'))
  })
})

describe('parseEditorMessage', () => {
  it('reads which formats are on', () => {
    assert.deepEqual(parseEditorMessage('{"type":"format","active":["bold",2,"h1"]}'), {
      type: 'format',
      active: ['bold', 'h1'],
    })
    assert.equal(parseEditorMessage('{"type":"format"}'), null)
  })

  it('accepts only the messages the page sends', () => {
    assert.deepEqual(parseEditorMessage('{"type":"body","html":"<p>x</p>"}'), { type: 'body', html: '<p>x</p>' })
    assert.equal(parseEditorMessage('{"type":"body"}'), null)
    assert.equal(parseEditorMessage('<p>x</p>'), null)
    assert.equal(parseEditorMessage({ type: 'body' }), null)
  })
})

describe('unlinkedChildren', () => {
  it('leaves out children the body already links to', () => {
    const children = [{ id, title: 'A' }, { id: 'b', title: 'B' }]
    assert.deepEqual(unlinkedChildren(`<a href="diary-note:${id}">A</a>`, children), [children[1]])
  })
})
