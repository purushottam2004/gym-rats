/**
 * Saves one note a moment after the person stops typing. Saves run one at a
 * time, and each one only lands if the note has not changed somewhere else.
 */
export type NoteChanges = { title?: string; html?: string }

export type SaveResult = { updatedAt: string } | { conflict: true } | { error: string }

export type SaveStatus = 'idle' | 'saving' | 'saved' | { error: string } | 'conflict'

export type Saver = {
  queue: (change: NoteChanges) => void
  /** Saves now. False if something is still unsaved. */
  flush: () => Promise<boolean>
  /** The version this editor last read or wrote. */
  version: () => string
  hasPending: () => boolean
  /** Forgets unsaved changes, for delete and reload. */
  drop: () => void
}

export function createSaver({
  version,
  save,
  onStatus,
  delayMs = 800,
}: {
  version: string
  save: (changes: NoteChanges, version: string) => Promise<SaveResult>
  onStatus: (status: SaveStatus) => void
  delayMs?: number
}): Saver {
  let current = version
  let pending: NoteChanges = {}
  let inFlight = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let chain: Promise<boolean> = Promise.resolve(true)
  let generation = 0

  const dirty = () => Object.keys(pending).length > 0

  function stopTimer() {
    if (timer) clearTimeout(timer)
    timer = null
  }

  async function send(): Promise<boolean> {
    if (!dirty()) return true
    const changes = pending
    const started = generation
    pending = {}
    inFlight += 1
    onStatus('saving')
    let result: SaveResult
    try {
      result = await save(changes, current)
    } catch (failure) {
      result = { error: failure instanceof Error ? failure.message : String(failure) }
    }
    inFlight -= 1
    if ('updatedAt' in result) {
      current = result.updatedAt
      onStatus('saved')
      return true
    }
    // Keep the change, newest text on top, so the next edit sends it again.
    if (started === generation) pending = { ...changes, ...pending }
    onStatus('conflict' in result ? 'conflict' : { error: result.error })
    return false
  }

  function flush() {
    stopTimer()
    chain = chain.then(send)
    return chain
  }

  return {
    queue(change) {
      pending = { ...pending, ...change }
      stopTimer()
      timer = setTimeout(() => void flush(), delayMs)
    },
    flush,
    version: () => current,
    hasPending: () => dirty() || inFlight > 0,
    drop() {
      stopTimer()
      pending = {}
      generation += 1
    },
  }
}
