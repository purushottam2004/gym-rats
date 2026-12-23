/** Every note's place in the tree, for breadcrumbs, the sidebar and moving. */
export type IndexedNote = {
  id: string
  workspaceId: string
  parentId: string | null
  title: string
}

export type NoteTree = {
  byId: Map<string, IndexedNote>
  /** Children in the order they were given. */
  childrenOf: Map<string, IndexedNote[]>
}

export function buildTree(notes: IndexedNote[]): NoteTree {
  const byId = new Map(notes.map((note) => [note.id, note]))
  const childrenOf = new Map<string, IndexedNote[]>()
  for (const note of notes) {
    if (!note.parentId) continue
    const siblings = childrenOf.get(note.parentId)
    if (siblings) siblings.push(note)
    else childrenOf.set(note.parentId, [note])
  }
  return { byId, childrenOf }
}

/** From the workspace's root note down to this one. */
export function pathTo(tree: NoteTree, id: string): IndexedNote[] {
  const path: IndexedNote[] = []
  const seen = new Set<string>()
  let note = tree.byId.get(id)
  while (note && !seen.has(note.id)) {
    seen.add(note.id)
    path.unshift(note)
    note = note.parentId ? tree.byId.get(note.parentId) : undefined
  }
  return path
}

/** The note and everything inside it. */
export function subtreeIds(tree: NoteTree, id: string): Set<string> {
  const ids = new Set<string>()
  const queue = [id]
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    if (ids.has(next)) continue
    ids.add(next)
    for (const child of tree.childrenOf.get(next) ?? []) queue.push(child.id)
  }
  return ids
}

/** Where a note can move: anywhere but itself, inside itself, or where it already is. */
export function moveTargets(tree: NoteTree, id: string): IndexedNote[] {
  const inside = subtreeIds(tree, id)
  const parentId = tree.byId.get(id)?.parentId
  return [...tree.byId.values()].filter((note) => !inside.has(note.id) && note.id !== parentId)
}

/** The list with one item moved a step up (-1) or down (+1). */
export function moveStep<T>(items: T[], index: number, step: -1 | 1): T[] {
  const target = index + step
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return items
  const next = [...items]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item as T)
  return next
}
