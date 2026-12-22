import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, describe, it } from 'node:test'
import { describeTree, parseCsv, readExport } from './notion-export.mjs'
import { uploadExport } from './notion-upload.mjs'

const hex = (n) => String(n).repeat(32)
const dir = mkdtempSync(path.join(tmpdir(), 'notion-export-'))
after(() => rmSync(dir, { recursive: true, force: true }))

function write(file, text) {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
  writeFileSync(path.join(dir, file), text)
}
const page = (title, body) =>
  `<html><body><article id="x" class="page sans"><header><h1 class="page-title">${title}</h1></header><div class="page-body">${body}</div></article></body></html>`

const enc = encodeURI
write('index.html', '<html></html>')
write(
  `Private & Shared/Home ${hex(1)}.html`,
  page(
    'Home &amp; Life',
    `<figure class="link-to-page"><a href="${enc(`Home ${hex(1)}/Trip ${hex(2)}.html`)}">Trip</a></figure>` +
      `<a href="https://www.notion.so/Trip-${hex(2)}">same</a><a href="https://example.com">web</a>` +
      `<a href="${enc(`Log ${hex(3)}.csv`)}">Log</a><div class="checkbox checkbox-on"></div><script>bad()</script>` +
      `<a href="../../../etc/passwd">out</a>`,
  ),
)
write(`Private & Shared/Home ${hex(1)}/Trip ${hex(2)}.html`, page('Trip', `<img src="${enc(`Trip ${hex(2)}/a b.png`)}">`))
write(`Private & Shared/Home ${hex(1)}/Trip ${hex(2)}/a b.png`, 'png')
write(`Private & Shared/Log ${hex(3)}.csv`, 'Name,Note\nDay one,"a, ""b"""\n')
write(`Private & Shared/Log ${hex(3)}/Day one ${hex(4)}.html`, page('Day one', '<p>x</p>'))
write(`Team/Secrets ${hex(5)}.html`, page('Secrets', '<p>pw</p>'))

const byTitle = (plan, title) => plan.notes.find((note) => note.title === title)

describe('readExport', () => {
  const plan = readExport(dir)

  it('builds the tree, with section folders as workspaces', () => {
    assert.deepEqual(plan.workspaces.sort(), ['Private & Shared', 'Team'])
    assert.equal(byTitle(plan, 'Trip').parent, byTitle(plan, 'Home & Life'))
    assert.equal(byTitle(plan, 'Day one').parent, byTitle(plan, 'Log'))
    assert.match(describeTree(plan), /\[Team\]\n {2}- Secrets/)
  })

  it('rewrites links, ticks and drops scripts', () => {
    const { html } = byTitle(plan, 'Home & Life').render('me')
    const trip = byTitle(plan, 'Trip').id
    assert.equal(html.split(`diary-note:${trip}`).length - 1, 2)
    assert.ok(html.includes(`diary-note:${byTitle(plan, 'Log').id}`))
    assert.ok(html.includes('href="https://example.com"'))
    assert.ok(html.includes('<input type="checkbox" checked>'))
    assert.ok(!html.includes('script'))
    assert.ok(!html.includes('passwd'))
  })

  it('turns local images into private files under the owner', () => {
    const { html, uploads } = byTitle(plan, 'Trip').render('me')
    assert.equal(uploads.length, 1)
    assert.match(uploads[0].key, /^me\/[0-9a-f]{32}\/a-b\.png$/)
    assert.ok(html.includes(`data-diary-file="${uploads[0].key}"`))
  })

  it('leaves out skipped pages', () => {
    const without = readExport(dir, { skip: ['secrets'] })
    assert.equal(byTitle(without, 'Secrets'), undefined)
    assert.deepEqual(without.workspaces, ['Private & Shared'])
  })

  it('reads quoted cells', () => {
    assert.deepEqual(parseCsv('a,b\n"x, ""y""",z\n'), [['a', 'b'], ['x, "y"', 'z']])
  })
})

/** Just enough of the Supabase client for the upload. */
function fakeDb() {
  const notes = []
  const workspaces = []
  const uploads = []
  const query = (rows) => {
    const q = {
      filters: [],
      patch: null,
      select: () => q,
      order: () => q,
      not: () => q,
      eq: (column, value) => (q.filters.push((r) => r[column] === value), q),
      is: (column, value) => (q.filters.push((r) => (r[column] ?? null) === value), q),
      limit: () => q,
      range: () => q,
      single: () => ({ data: rows.filter((r) => q.filters.every((f) => f(r)))[0], error: null }),
      insert: (row) => {
        assert.ok(!row.parent_id || notes.some((n) => n.id === row.parent_id), 'parent first')
        notes.push(row)
        return { data: null, error: null }
      },
      update: (patch) => ((q.patch = patch), q),
      then: (resolve) => {
        const found = rows.filter((r) => q.filters.every((f) => f(r)))
        if (q.patch) found.forEach((r) => Object.assign(r, q.patch))
        resolve({ data: found, error: null })
      },
    }
    return q
  }
  return {
    notes,
    uploads,
    from: (table) => query(table === 'diary_notes' ? notes : workspaces),
    rpc: async (_, { p_name }) => {
      const id = `w${workspaces.length}`
      workspaces.push({ id, name: p_name })
      notes.push({ id: `root-${id}`, workspace_id: id, parent_id: null })
      return { data: id, error: null }
    },
    storage: { from: () => ({ upload: async (key) => (uploads.push(key), { error: null }) }) },
  }
}

describe('uploadExport', () => {
  it('adds everything once and keeps edits on a second run', async () => {
    const db = fakeDb()
    const first = await uploadExport(db, 'me', readExport(dir))
    assert.equal(first.added, 5)
    assert.equal(first.files, 1)
    assert.deepEqual(first.problems, [])

    const second = await uploadExport(db, 'me', readExport(dir))
    assert.equal(second.added, 0)
    assert.equal(second.kept, 5)
    assert.equal(db.uploads.length, 1)
  })

  it('puts a new child beside its existing parent, whatever that workspace is called', async () => {
    const db = fakeDb()
    const plan = readExport(dir)
    const parent = plan.notes.find((note) => note.parent).parent
    // The parent was copied earlier into a workspace with another name.
    db.notes.push({ id: 'old', source_id: parent.sourceId, workspace_id: 'mine', parent_id: 'top' })
    db.notes.push({ id: 'top', workspace_id: 'mine', parent_id: null })
    await uploadExport(db, 'me', plan)
    const children = db.notes.filter((note) => note.parent_id === 'old')
    assert.ok(children.length > 0)
    assert.ok(children.every((note) => note.workspace_id === 'mine'))
  })
})
