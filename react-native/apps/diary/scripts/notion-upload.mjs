/**
 * Writes a parsed export into Supabase as the signed-in person. Pages already
 * imported are left as they are unless `overwrite` is set, so edits made in
 * Diary survive a second run.
 */
import { Buffer } from 'node:buffer'
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const MAX_HTML_BYTES = 2_000_000
const MAX_FILE_BYTES = 52_428_800
const PAGE = 1000

const TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.csv': 'text/csv',
  '.txt': 'text/plain',
}

function check({ data, error }, what) {
  if (error) throw new Error(`${what}: ${error.message}`)
  return data
}

async function existingNotes(db) {
  const found = new Map()
  for (let from = 0; ; from += PAGE) {
    const rows = check(
      await db
        .from('diary_notes')
        .select('id, source_id')
        .not('source_id', 'is', null)
        .order('id')
        .range(from, from + PAGE - 1),
      'Reading notes',
    )
    for (const row of rows) found.set(row.source_id, row.id)
    if (rows.length < PAGE) return found
  }
}

async function workspaceRoot(db, name) {
  const found = check(
    await db.from('diary_workspaces').select('id').eq('name', name).order('created_at').limit(1),
    'Reading workspaces',
  )
  const id = found[0]?.id ?? check(await db.rpc('diary_create_workspace', { p_name: name }), `Creating ${name}`)
  const root = check(
    await db.from('diary_notes').select('id').eq('workspace_id', id).is('parent_id', null).single(),
    `Reading ${name}`,
  )
  return { workspaceId: id, noteId: root.id }
}

export async function uploadExport(db, userId, plan, { overwrite = false, log = () => {} } = {}) {
  const already = await existingNotes(db)
  for (const note of plan.notes) note.id = already.get(note.sourceId) ?? note.id

  const roots = new Map()
  for (const name of plan.workspaces) roots.set(name, await workspaceRoot(db, name))

  const depth = (note) => (note.parent ? depth(note.parent) + 1 : 0)
  // Parents first. Rendering a parent also records the order of its children.
  const queue = [...plan.notes].sort((a, b) => depth(a) - depth(b))
  const rendered = new Map(queue.map((note) => [note, note.render(userId)]))
  const summary = { added: 0, updated: 0, kept: 0, files: 0, problems: [] }

  for (const note of queue) {
    const exists = already.has(note.sourceId)
    if (exists && !overwrite) {
      summary.kept++
      continue
    }
    let { html } = rendered.get(note)
    for (const { key, file } of rendered.get(note).uploads) {
      const name = path.basename(file)
      if (statSync(file).size > MAX_FILE_BYTES) {
        summary.problems.push(`${note.title}: ${name} is over 50 MB, not uploaded`)
        continue
      }
      const { error } = await db.storage.from('diary-files').upload(key, readFileSync(file), {
        upsert: true,
        contentType: TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      })
      if (error) summary.problems.push(`${note.title}: ${name} not uploaded (${error.message})`)
      else summary.files++
    }
    if (Buffer.byteLength(html) > MAX_HTML_BYTES) {
      summary.problems.push(`${note.title}: page is over 2 MB, imported empty`)
      html = ''
    }

    const root = roots.get(note.workspace)
    const row = {
      title: note.title,
      html,
      position: Math.min(note.order, 1_000_000),
    }
    if (exists) {
      check(await db.from('diary_notes').update(row).eq('id', note.id), `Updating ${note.title}`)
      summary.updated++
    } else {
      check(
        await db.from('diary_notes').insert({
          ...row,
          id: note.id,
          user_id: userId,
          workspace_id: root.workspaceId,
          parent_id: note.parent ? note.parent.id : root.noteId,
          source_id: note.sourceId,
        }),
        `Adding ${note.title}`,
      )
      summary.added++
    }
    log(`${exists ? 'updated' : 'added'}  ${note.title}`)
  }
  return summary
}
