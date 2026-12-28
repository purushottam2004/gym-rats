import { useAuth } from '@rn/auth'
import 'expo-sqlite/localStorage/install'
import { useRouter } from 'expo-router'
import { useDiaryRoutes } from '../navigation/diaryRoutes'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { listNotes, listWorkspaces } from './db'
import type { Workspace } from './model'
import { buildTree, type IndexedNote, type NoteTree } from './tree'

const LAST_WORKSPACE_KEY = 'diary-workspace'

type Notes = {
  /** Null until the first load. */
  workspaces: Workspace[] | null
  tree: NoteTree
  /** The workspace shown on the Notes tab. */
  activeId: string | null
  select: (workspaceId: string) => void
  refresh: () => Promise<void>
  setTitle: (noteId: string, title: string) => void
  /** Goes to a note. A workspace's root note is the Notes tab itself. */
  open: (noteId: string, how?: 'push' | 'back-to') => void
  error: string | null
}

const NotesContext = createContext<Notes | null>(null)

export function useNotes(): Notes {
  const notes = useContext(NotesContext)
  if (!notes) throw new Error('useNotes needs NotesProvider')
  return notes
}

export function NotesProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const router = useRouter()
  const routes = useDiaryRoutes()
  const userId = session?.user.id ?? null
  const [data, setData] = useState<{
    userId: string
    workspaces: Workspace[]
    notes: IndexedNote[]
  } | null>(null)
  const [selected, setSelected] = useState<string | null>(() => localStorage.getItem(LAST_WORKSPACE_KEY))
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(
    () =>
      userId
        ? Promise.all([listWorkspaces(), listNotes()]).then(([workspaces, notes]) => {
            if ('error' in workspaces) setError(workspaces.error)
            else if ('error' in notes) setError(notes.error)
            else {
              setError(null)
              setData({ userId, workspaces: workspaces.data, notes: notes.data })
            }
          })
        : Promise.resolve(),
    [userId],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Never show one account's list to the next one.
  const current = data && data.userId === userId ? data : null
  const tree = useMemo(() => buildTree(current?.notes ?? []), [current])
  const activeId =
    current?.workspaces.find((w) => w.id === selected)?.id ?? current?.workspaces[0]?.id ?? null

  const select = useCallback((workspaceId: string) => {
    localStorage.setItem(LAST_WORKSPACE_KEY, workspaceId)
    setSelected(workspaceId)
  }, [])

  const setTitle = useCallback((noteId: string, title: string) => {
    setData((was) =>
      was ? { ...was, notes: was.notes.map((n) => (n.id === noteId ? { ...n, title } : n)) } : was,
    )
  }, [])

  const open = useCallback(
    (noteId: string, how: 'push' | 'back-to' = 'push') => {
      const note = tree.byId.get(noteId)
      if (note && !note.parentId) {
        select(note.workspaceId)
        router.dismissTo(routes.home)
        return
      }
      const to = routes.note(noteId)
      if (how === 'back-to') router.dismissTo(to)
      else router.push(to)
    },
    [tree, select, router, routes],
  )

  const value = useMemo(
    () => ({
      workspaces: current?.workspaces ?? null,
      tree,
      activeId,
      select,
      refresh,
      setTitle,
      open,
      error,
    }),
    [current, tree, activeId, select, refresh, setTitle, open, error],
  )

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
}
