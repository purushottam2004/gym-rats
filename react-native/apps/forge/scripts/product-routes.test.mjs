import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { HOSTED, productRouteFiles } from './product-routes.mjs'

const routes = fileURLToPath(new URL('../src/app', import.meta.url))

function list(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? list(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}

test('every hosted screen has an up to date route file (run `pnpm --filter forge routes`)', () => {
  const expected = productRouteFiles()
  const actual = Object.keys(HOSTED).flatMap((app) => list(join(routes, `(${app})`)))
  assert.deepEqual(actual.sort(), [...expected.keys()].sort())
  for (const [path, contents] of expected) assert.equal(readFileSync(path, 'utf8'), contents, path)
})

test('only Profile is shared between hosted apps', () => {
  const seen = new Map()
  for (const path of productRouteFiles().keys()) {
    const url = path.slice(routes.length).replace(/\/\([^)]*\)/g, '')
    if (url.endsWith('/_layout.tsx')) continue
    seen.set(url, (seen.get(url) ?? 0) + 1)
  }
  const shared = [...seen].filter(([, count]) => count > 1).map(([url]) => url)
  assert.deepEqual(shared, ['/profile.tsx'])
})
