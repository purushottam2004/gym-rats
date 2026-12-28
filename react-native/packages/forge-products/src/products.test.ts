import assert from 'node:assert/strict'
import test from 'node:test'
import { FORGE_PRODUCTS, getForgeProduct, isForgeProductId } from './products.ts'

test('every product id is unique', () => {
  const ids = FORGE_PRODUCTS.map((p) => p.id)
  assert.equal(new Set(ids).size, ids.length)
})

test('getForgeProduct resolves known ids', () => {
  assert.equal(getForgeProduct('echo')?.title, 'Echo')
  assert.equal(getForgeProduct('missing'), undefined)
})

test('isForgeProductId guards routes', () => {
  assert.equal(isForgeProductId('diary'), true)
  assert.equal(isForgeProductId('forge'), false)
})