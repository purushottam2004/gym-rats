import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'))

// EAS reads app.json without pnpm's NODE_PATH, so a plugin that is only installed for
// another app resolves on a developer's machine and then stops every over-the-air publish.
test('every config plugin in app.json is a dependency of Forge', () => {
  const { dependencies } = read('package.json')
  const missing = read('app.json')
    .expo.plugins.map((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin))
    .filter((name) => !name.startsWith('./') && !dependencies[name])
  assert.deepEqual(missing, [])
})
