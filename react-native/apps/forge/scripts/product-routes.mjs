// Forge mounts Echo, Threads and Assets by pointing one route file at each of their screens,
// inside a route group, so their URLs (and every router.push in them) stay the same.
// Run `pnpm --filter forge routes` after adding or removing a screen in one of those apps.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const HOSTED = {
  echo: 'EchoEmbeddedRoot',
  threads: 'ThreadsEmbeddedRoot',
  assets: 'AssetsEmbeddedRoot',
}

/** Screens Forge owns itself, or that only exist to start or debug a standalone app. */
const SKIPPED = new Set([
  '_layout.tsx',
  'index.tsx',
  'login.tsx',
  'reset-password.tsx',
  'delete-account.tsx',
  'chrome-preview.tsx',
  'scroll-smoke.tsx',
])

const forge = fileURLToPath(new URL('..', import.meta.url))
const apps = join(forge, '..')

function screens(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return screens(path, base)
    return entry.name.endsWith('.tsx') ? [relative(base, path).split(sep).join('/')] : []
  })
}

function importPath(from, to) {
  return relative(dirname(from), to).split(sep).join('/').replace(/\.tsx$/, '')
}

/** Every route file Forge should hold for the hosted apps, as path -> contents. */
export function productRouteFiles() {
  const files = new Map()
  for (const [app, root] of Object.entries(HOSTED)) {
    const source = join(apps, app, 'src', 'app')
    const group = join(forge, 'src', 'app', `(${app})`)
    const layout = join(group, '_layout.tsx')
    files.set(
      layout,
      `export { default } from '${importPath(layout, join(apps, app, 'src', 'navigation', `${root}.tsx`))}'\n\n` +
        `export const unstable_settings = { initialRouteName: '(tabs)' }\n`,
    )
    for (const screen of screens(source)) {
      // The tab bar layouts are real layouts; only the top-level files above are skipped.
      if (SKIPPED.has(screen)) continue
      const target = join(group, screen)
      files.set(target, `export { default } from '${importPath(target, join(source, screen))}'\n`)
    }
  }
  return files
}

export function writeProductRoutes() {
  for (const app of Object.keys(HOSTED)) {
    rmSync(join(forge, 'src', 'app', `(${app})`), { recursive: true, force: true })
  }
  for (const [path, contents] of productRouteFiles()) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, contents)
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) writeProductRoutes()
