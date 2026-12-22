/**
 * pnpm import:notion <export.zip or folder> [--dry-run] [--overwrite]
 *                    [--skip "Page title"]... [--workspace "Name"]
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'
import { parseArgs } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { describeTree, exportRoot, readExport } from './notion-export.mjs'
import { uploadExport } from './notion-upload.mjs'

function unzip(zip, into) {
  // macOS `unzip` mangles non-English file names; `ditto` does not.
  if (process.platform === 'darwin') execFileSync('ditto', ['-x', '-k', zip, into])
  else execFileSync('unzip', ['-q', '-o', zip, '-d', into])
}

/** Notion puts further zips ("…-Part-1.zip") inside the one it sends. */
function unpack(zip, into) {
  unzip(zip, into)
  for (const name of readdirSync(into)) {
    if (/^Export-.*\.zip$/i.test(name)) unzip(path.join(into, name), into)
  }
}

function ask(question, { hidden = false } = {}) {
  let muted = false
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding)
      done()
    },
  })
  const prompt = createInterface({ input: process.stdin, output, terminal: true })
  return new Promise((resolve) => {
    prompt.question(question, (answer) => {
      prompt.close()
      if (hidden) process.stdout.write('\n')
      resolve(answer)
    })
    muted = hidden
  })
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'dry-run': { type: 'boolean', default: false },
    overwrite: { type: 'boolean', default: false },
    skip: { type: 'string', multiple: true, default: [] },
    workspace: { type: 'string', default: 'Notion' },
  },
})

// pnpm runs the script from the app folder; read the path from where it was typed.
const source = positionals[0] && path.resolve(process.env.INIT_CWD ?? process.cwd(), positionals[0])
if (!source) {
  console.error('Usage: pnpm import:notion <export.zip or folder> [--dry-run] [--skip "Title"]')
  process.exit(1)
}

let temporary = null
try {
  let folder = source
  if (statSync(source).isFile()) {
    temporary = mkdtempSync(path.join(tmpdir(), 'diary-import-'))
    unpack(source, temporary)
    folder = temporary
  }
  const plan = readExport(exportRoot(folder), { skip: values.skip, defaultWorkspace: values.workspace })
  console.log(describeTree(plan))
  console.log(`\n${plan.notes.length} pages in ${plan.workspaces.length} workspace(s).`)

  if (!values['dry-run']) {
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL
    const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    if (!url || !key) throw new Error('Fill apps/diary/.env with the Supabase URL and key first.')
    const db = createClient(url, key, { auth: { persistSession: false } })
    console.log(`\nSign in to Diary to import into ${new URL(url).host}`)
    const email = await ask('Email: ')
    const password = await ask('Password: ', { hidden: true })
    const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(`Sign in failed: ${error.message}`)
    const summary = await uploadExport(db, data.user.id, plan, {
      overwrite: values.overwrite,
      log: (line) => console.log(line),
    })
    console.log(
      `\nAdded ${summary.added}, updated ${summary.updated}, left as they were ${summary.kept}, files ${summary.files}.`,
    )
    for (const problem of summary.problems) console.log(`! ${problem}`)
    await db.auth.signOut({ scope: 'local' })
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
} finally {
  if (temporary) rmSync(temporary, { recursive: true, force: true })
}
