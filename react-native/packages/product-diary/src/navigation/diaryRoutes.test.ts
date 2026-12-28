import assert from 'node:assert/strict'
import test from 'node:test'
import { createDiaryRoutes, embeddedDiaryRoutes, standaloneDiaryRoutes } from './diaryRoutes.ts'

test('standalone diary routes stay at app root', () => {
  assert.equal(standaloneDiaryRoutes.home, '/')
  assert.equal(standaloneDiaryRoutes.search, '/search')
  assert.deepEqual(standaloneDiaryRoutes.note('abc'), { pathname: '/note/[id]', params: { id: 'abc' } })
  assert.equal(standaloneDiaryRoutes.noteIdFromPathname('/note/abc'), 'abc')
})

test('embedded diary routes live under /product/diary', () => {
  assert.equal(embeddedDiaryRoutes.home, '/product/diary')
  assert.equal(embeddedDiaryRoutes.profile, '/product/diary/profile')
  assert.equal(embeddedDiaryRoutes.noteIdFromPathname('/product/diary/note/x'), 'x')
})

test('createDiaryRoutes custom base', () => {
  const r = createDiaryRoutes('/forge/diary')
  assert.equal(r.search, '/forge/diary/search')
})