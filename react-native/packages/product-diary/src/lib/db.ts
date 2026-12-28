import { getSupabaseClient } from '@rn/auth'
import type { Note, NoteLink, Workspace } from './model'
import type { NoteChanges, SaveResult } from './saver'
import type { IndexedNote } from './tree'

type Result<T> = { data: T } | { error: string }

/** The API returns at most this many rows per request. */
const PAGE = 1000

export async function listWorkspaces(): Promise<Result<Workspace[]>> {
  const { data, error } = await getSupabaseClient()
    .from('diary_workspaces')
    .select('id, name')
    .order('position')
    .order('created_at')
  if (error) return { error: error.message }
  return { data: data ?? [] }
}

/** Every note without its body, in display order. */
export async function listNotes(): Promise<Result<IndexedNote[]>> {
  const notes: IndexedNote[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await getSupabaseClient()
      .from('diary_notes')
      .select('id, workspace_id, parent_id, title')
      .order('position')
      .order('created_at')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) return { error: error.message }
    for (const row of data ?? []) {
      notes.push({
        id: row.id,
        workspaceId: row.workspace_id,
        parentId: row.parent_id,
        title: row.title,
      })
    }
    if ((data?.length ?? 0) < PAGE) return { data: notes }
  }
}

export async function createWorkspace(name: string): Promise<Result<string>> {
  const { data, error } = await getSupabaseClient().rpc('diary_create_workspace', { p_name: name })
  if (error) return { error: error.message }
  return { data: data as string }
}

export async function loadNote(id: string): Promise<Result<{ note: Note; children: NoteLink[] }>> {
  const db = getSupabaseClient()
  const [noteRes, childrenRes] = await Promise.all([
    db
      .from('diary_notes')
      .select('id, workspace_id, parent_id, title, html, updated_at')
      .eq('id', id)
      .single(),
    db
      .from('diary_notes')
      .select('id, title')
      .eq('parent_id', id)
      .order('position')
      .order('created_at'),
  ])
  if (noteRes.error) return { error: noteRes.error.message }
  if (childrenRes.error) return { error: childrenRes.error.message }
  const row = noteRes.data
  return {
    data: {
      note: {
        id: row.id,
        workspaceId: row.workspace_id,
        parentId: row.parent_id,
        title: row.title,
        html: row.html,
        updatedAt: row.updated_at,
      },
      children: childrenRes.data ?? [],
    },
  }
}

async function userId(): Promise<string | null> {
  const { data } = await getSupabaseClient().auth.getSession()
  return data.session?.user.id ?? null
}

export async function createNote(
  parent: { id: string; workspaceId: string },
  title: string,
): Promise<Result<string>> {
  const owner = await userId()
  if (!owner) return { error: 'Not signed in' }
  const { data, error } = await getSupabaseClient()
    .from('diary_notes')
    .insert({
      user_id: owner,
      workspace_id: parent.workspaceId,
      parent_id: parent.id,
      title,
      position: Math.floor(Date.now() / 1000),
    })
    .select('id')
    .single()
  if (error) return { error: error.message }
  return { data: data.id as string }
}

/** Writes only if the note is still at `version`, so an old screen can't undo newer text. */
export async function saveNote(
  id: string,
  changes: NoteChanges,
  version: string,
): Promise<SaveResult> {
  const { data, error } = await getSupabaseClient()
    .from('diary_notes')
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('updated_at', version)
    .select('updated_at')
  if (error) return { error: error.message }
  const row = data?.[0]
  return row ? { updatedAt: row.updated_at as string } : { conflict: true }
}

/** Also removes the notes inside it (the database cascades). */
export async function deleteNote(id: string): Promise<string | null> {
  const { error } = await getSupabaseClient().from('diary_notes').delete().eq('id', id)
  return error ? error.message : null
}

export type SearchHit = { id: string; workspaceId: string; title: string; snippet: string }

/** The ids of the notes edited last, newest first. */
export async function recentNoteIds(): Promise<Result<string[]>> {
  const { data, error } = await getSupabaseClient()
    .from('diary_notes')
    .select('id')
    .order('updated_at', { ascending: false })
    .limit(15)
  if (error) return { error: error.message }
  return { data: (data ?? []).map((row) => row.id as string) }
}

export async function searchNotes(query: string): Promise<Result<SearchHit[]>> {
  const { data, error } = await getSupabaseClient().rpc('diary_search', { p_query: query })
  if (error) return { error: error.message }
  const rows = (data ?? []) as { id: string; workspace_id: string; title: string; snippet: string }[]
  return {
    data: rows.map((row) => ({
      id: row.id,
      workspaceId: row.workspace_id,
      title: row.title,
      snippet: row.snippet,
    })),
  }
}

async function call(name: string, args: Record<string, unknown>): Promise<string | null> {
  const { error } = await getSupabaseClient().rpc(name, args)
  return error ? error.message : null
}

export function moveNote(id: string, parentId: string) {
  return call('diary_move_note', { p_note: id, p_parent: parentId })
}

export function reorderNotes(parentId: string, ids: string[]) {
  return call('diary_reorder_notes', { p_parent: parentId, p_ids: ids })
}

export function reorderWorkspaces(ids: string[]) {
  return call('diary_reorder_workspaces', { p_ids: ids })
}

export function renameWorkspace(id: string, name: string) {
  return call('diary_rename_workspace', { p_workspace: id, p_name: name })
}

export async function fileUrls(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {}
  const { data } = await getSupabaseClient().storage.from('diary-files').createSignedUrls(paths, 3600)
  const urls: Record<string, string> = {}
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) urls[item.path] = item.signedUrl
  }
  return urls
}

/** Stores an image in the account's private folder and returns its path and a signed address. */
export async function uploadImage(
  file: Blob | ArrayBuffer,
  contentType: string,
): Promise<Result<{ path: string; url: string }>> {
  const owner = await userId()
  if (!owner) return { error: 'Not signed in' }
  const extension = contentType.split('/')[1]?.replace(/[^a-z0-9]/gi, '') || 'jpg'
  const path = `${owner}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`
  const storage = getSupabaseClient().storage.from('diary-files')
  const uploaded = await storage.upload(path, file, { contentType })
  if (uploaded.error) return { error: uploaded.error.message }
  const signed = await storage.createSignedUrl(path, 3600)
  if (signed.error) return { error: signed.error.message }
  return { data: { path, url: signed.data.signedUrl } }
}
