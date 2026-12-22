/**
 * Reads an unzipped Notion "HTML" export into a tree of notes. No network, no
 * sign-in. Layout: `Title <id>.html`, with sub-pages and files in a folder of
 * the same name; databases may also come as `.csv` beside a folder of rows.
 */
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const NOTION_ID = /[ -]([0-9a-f]{32})$/i
const EXPORT_ROOT = /^Export-[0-9a-f-]{36}$/i

export const NOTE_PREFIX = 'diary-note:'

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }

export function decodeEntities(text) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, name) => {
    if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? match
    const hex = name[1] === 'x' || name[1] === 'X'
    const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10)
    return Number.isFinite(code) && code <= 0x10ffff ? String.fromCodePoint(code) : match
  })
}

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const stemOf = (name) => name.replace(/(_all)?\.(html|csv)$/i, '')
const bareName = (stem) => stem.replace(NOTION_ID, '').trim()
const idOf = (stem) => NOTION_ID.exec(stem)?.[1]?.toLowerCase() ?? null
const hashId = (text) => createHash('sha1').update(text).digest('hex').slice(0, 32)

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === '__MACOSX') continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, files)
    else if (entry.isFile()) files.push(full)
  }
  return files
}

/** Steps into the single `Export-<uuid>` folder that Notion wraps around everything. */
export function exportRoot(dir) {
  const entries = readdirSync(dir, { withFileTypes: true }).filter((e) => !e.name.startsWith('.'))
  const wraps = entries.filter((e) => e.isDirectory() && EXPORT_ROOT.test(e.name))
  const others = entries.filter((e) => !e.isDirectory() && !/\.zip$/i.test(e.name))
  return wraps.length === 1 && others.length === 0 ? path.join(dir, wraps[0].name) : dir
}

export function parseCsv(text) {
  const rows = [[]]
  let cell = ''
  let quoted = false
  const source = text.replace(/^\ufeff/, '')
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (source[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (char === '"') quoted = true
    else if (char === ',') {
      rows.at(-1).push(cell)
      cell = ''
    } else if (char === '\n') {
      rows.at(-1).push(cell.replace(/\r$/, ''))
      cell = ''
      rows.push([])
    } else cell += char
  }
  if (cell || rows.at(-1).length) rows.at(-1).push(cell)
  return rows.filter((row) => row.length)
}

export function parsePage(source) {
  const title = /<h1 class="page-title"[^>]*>([\s\S]*?)<\/h1>/.exec(source)?.[1] ?? ''
  const icon = /<div class="page-header-icon[^"]*"><span class="icon">([^<]*)<\/span>/.exec(source)?.[1]
  const properties = /<table class="properties">[\s\S]*?<\/table>/.exec(source)?.[0] ?? ''
  const open = /<div class="page-body"[^>]*>/.exec(source)
  let body = ''
  if (open) {
    const start = open.index + open[0].length
    const article = source.lastIndexOf('</article>')
    const end = source.lastIndexOf('</div>', article === -1 ? source.length : article)
    body = source.slice(start, end > start ? end : source.length)
  }
  const plain = decodeEntities(title.replace(/<[^>]*>/g, '')).trim()
  return {
    title: [icon ? decodeEntities(icon).trim() : '', plain].filter(Boolean).join(' '),
    html: properties + body,
  }
}

function cleanMarkup(html) {
  return html
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(
      /<div class="checkbox checkbox-(on|off)"><\/div>/g,
      (_, state) => `<input type="checkbox"${state === 'on' ? ' checked' : ''}>`,
    )
}

const safeName = (name) =>
  name
    .normalize('NFKD')
    .replace(/[^a-z0-9._-]+/gi, '-')
    .slice(-80) || 'file'

/**
 * @returns {{ notes: Array<object>, workspaces: string[] }} Each note has
 * `sourceId`, `id`, `title`, `workspace`, `parent` (a note or null) and a
 * `render(userId)` giving its HTML plus the files to upload.
 */
export function readExport(dir, { defaultWorkspace = 'Notion', skip = [], newId = randomUUID } = {}) {
  const root = exportRoot(dir)
  const files = walk(root)
  const pageFiles = files.filter(
    (file) => /\.html$/i.test(file) && path.relative(root, file) !== 'index.html',
  )
  if (pageFiles.length === 0) {
    const markdown = files.some((file) => /\.md$/i.test(file))
    throw new Error(
      markdown
        ? 'This is a Markdown export. Export again and choose HTML.'
        : `No exported pages found in ${dir}`,
    )
  }

  const byStem = new Map()
  for (const file of pageFiles) {
    byStem.set(path.join(path.dirname(file), stemOf(path.basename(file))), { file, kind: 'html' })
  }
  // A database without a page of its own becomes a note holding its table.
  const csvFiles = files.filter((file) => /\.csv$/i.test(file))
  for (const file of csvFiles.sort((a, b) => Number(/_all\.csv$/i.test(b)) - Number(/_all\.csv$/i.test(a)))) {
    const key = path.join(path.dirname(file), stemOf(path.basename(file)))
    if (!byStem.has(key)) byStem.set(key, { file, kind: 'csv' })
  }

  const notes = [...byStem].map(([key, { file, kind }]) => {
    const stem = path.basename(key)
    const page = kind === 'html' ? parsePage(readFileSync(file, 'utf8')) : { title: '', html: '' }
    return {
      key,
      file,
      kind,
      sourceId: idOf(stem) ?? hashId(path.relative(root, key)),
      id: newId(),
      title: (page.title || bareName(stem) || 'Untitled').slice(0, 500),
      body: page.html,
      parent: null,
      workspace: defaultWorkspace,
      order: Number.MAX_SAFE_INTEGER,
    }
  })

  // The folder a page sits in names its parent. Folders no page owns at the top
  // of the export (teamspaces, "Private & Shared") become workspaces.
  function ownerOf(folder) {
    if (byStem.has(folder)) return notes.find((note) => note.key === folder)
    const name = path.basename(folder)
    const siblings = notes.filter((note) => path.dirname(note.key) === path.dirname(folder))
    return (
      siblings.find((note) => bareName(path.basename(note.key)) === bareName(name)) ??
      siblings.find((note) => idOf(name) && note.sourceId === idOf(name))
    )
  }
  for (const note of notes) {
    let folder = path.dirname(note.key)
    let outermost = null
    while (folder !== root) {
      const owner = ownerOf(folder)
      if (owner && owner !== note) {
        note.parent = owner
        break
      }
      outermost = path.basename(folder)
      folder = path.dirname(folder)
    }
    if (!note.parent && outermost) note.workspace = bareName(outermost)
  }
  for (const note of notes) {
    let top = note
    while (top.parent) top = top.parent
    note.workspace = top.workspace
  }

  const skipped = skip.map((name) => name.toLowerCase())
  const isSkipped = (note) => {
    for (let current = note; current; current = current.parent) {
      if (skipped.includes(current.title.toLowerCase())) return true
      if (skipped.includes(bareName(path.basename(current.key)).toLowerCase())) return true
    }
    return skipped.includes(note.workspace.toLowerCase())
  }
  const kept = notes.filter((note) => !isSkipped(note))
  const byId = new Map(kept.map((note) => [note.sourceId, note]))
  const byFile = new Map()
  for (const note of kept) byFile.set(note.file, note)
  for (const file of csvFiles) {
    const note = kept.find((n) => n.key === path.join(path.dirname(file), stemOf(path.basename(file))))
    if (note) byFile.set(file, note)
  }
  const hidden = new Set(notes.filter(isSkipped).map((note) => note.file))

  /** What an `href` or `src` in `note` points at. */
  function resolve(note, raw) {
    const value = decodeEntities(raw)
    if (value.startsWith('#') || value.startsWith(NOTE_PREFIX)) return null
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
      const notion = /^https?:\/\/(?:www\.|app\.)?notion\.(?:so|site|com)\/.*?([0-9a-f]{32})(?:[?#]|$)/i.exec(value)
      const target = notion && byId.get(notion[1].toLowerCase())
      return target ? { note: target } : null
    }
    let relative = value.split('#')[0].split('?')[0]
    try {
      relative = decodeURIComponent(relative)
    } catch {
      // A stray % in a file name: use it as written.
    }
    const full = path.resolve(path.dirname(note.file), relative)
    if (!full.startsWith(root + path.sep)) return { missing: true }
    if (byFile.has(full)) return { note: byFile.get(full) }
    if (hidden.has(full)) return { missing: true }
    const linkedId = idOf(stemOf(path.basename(full)))
    if (/\.(html|csv)$/i.test(full) && linkedId && byId.has(linkedId)) return { note: byId.get(linkedId) }
    if (existsSync(full) && statSync(full).isFile()) return { file: full }
    return { missing: true }
  }

  function tableFromCsv(note) {
    const [header = [], ...rows] = parseCsv(readFileSync(note.file, 'utf8'))
    const children = kept.filter((child) => child.parent === note)
    const cell = (text, column) => {
      const row = column === 0 ? children.find((child) => bareName(path.basename(child.key)) === text.trim()) : null
      return row ? `<a href="${NOTE_PREFIX}${row.id}">${escapeHtml(text)}</a>` : escapeHtml(text)
    }
    const line = (cells, tag) => `<tr>${cells.map((text, i) => `<${tag}>${tag === 'td' ? cell(text, i) : escapeHtml(text)}</${tag}>`).join('')}</tr>`
    return `<table><thead>${line(header, 'th')}</thead><tbody>${rows.map((row) => line(row, 'td')).join('')}</tbody></table>`
  }

  for (const note of kept) {
    note.render = (userId) => {
      if (note.kind === 'csv') return { html: tableFromCsv(note), uploads: [] }
      const uploads = new Map()
      let order = 0
      const html = cleanMarkup(note.body).replace(
        /(<[a-z][^<>]*?)\s(href|src)="([^"]*)"/gi,
        (match, before, attribute, raw) => {
          const target = resolve(note, raw)
          if (!target) return match
          if (target.note) {
            if (target.note.parent === note) target.note.order = Math.min(target.note.order, order++)
            return `${before} ${attribute}="${NOTE_PREFIX}${target.note.id}"`
          }
          if (target.file) {
            const relative = path.relative(root, target.file)
            const key = `${userId}/${hashId(relative)}/${safeName(path.basename(target.file))}`
            uploads.set(key, target.file)
            return `${before} data-diary-file="${key}"`
          }
          return before
        },
      )
      return { html, uploads: [...uploads].map(([key, file]) => ({ key, file })) }
    }
  }

  return { notes: kept, workspaces: [...new Set(kept.map((note) => note.workspace))] }
}

/** The tree as text, for checking an export before anything is written. */
export function describeTree(plan) {
  const lines = []
  const add = (note, depth) => {
    lines.push(`${'  '.repeat(depth)}- ${note.title}`)
    for (const child of plan.notes.filter((n) => n.parent === note)) add(child, depth + 1)
  }
  for (const workspace of plan.workspaces) {
    lines.push(`[${workspace}]`)
    for (const note of plan.notes.filter((n) => !n.parent && n.workspace === workspace)) add(note, 1)
  }
  return lines.join('\n')
}
