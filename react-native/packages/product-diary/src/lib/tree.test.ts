import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildTree, moveStep, moveTargets, pathTo, subtreeIds } from './tree.ts'

const note = (id: string, parentId: string | null) => ({ id, parentId, workspaceId: 'w', title: id })
const tree = buildTree([note('root', null), note('a', 'root'), note('b', 'a'), note('c', 'root')])
const ids = (notes: { id: string }[]) => notes.map((n) => n.id)

describe('note tree', () => {
  it('walks from the root to a note', () => {
    assert.deepEqual(ids(pathTo(tree, 'b')), ['root', 'a', 'b'])
    assert.deepEqual(pathTo(tree, 'missing'), [])
  })

  it('survives a parent loop', () => {
    const loop = buildTree([note('x', 'y'), note('y', 'x')])
    assert.equal(pathTo(loop, 'x').length, 2)
    assert.equal(subtreeIds(loop, 'x').size, 2)
  })

  it('never offers a note, its insides or its parent as a destination', () => {
    assert.deepEqual(ids(moveTargets(tree, 'a')), ['c'])
    assert.deepEqual(ids(moveTargets(tree, 'b')), ['root', 'c'])
  })

  it('moves one step and stops at the ends', () => {
    assert.deepEqual(moveStep(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b'])
    assert.deepEqual(moveStep(['a', 'b'], 0, -1), ['a', 'b'])
    assert.deepEqual(moveStep(['a', 'b'], 1, 1), ['a', 'b'])
  })
})
