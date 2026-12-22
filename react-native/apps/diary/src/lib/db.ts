import { getSupabaseClient } from '@rn/auth'
import type { Note, NoteLink, Workspace } from './model'

type Result<T> = { data: T } | { error: string }

export async function listWorkspaces(): Promise<Result<Workspace[]>> {
  const { data, error } = await getSupabaseClient()
    .from('diary_workspaces')
    .select('id, name')
    .order('created_at')
  if (error) return { error: error.message }
  return { data: data ?? [] }
}

export async function createWorkspace(name: string): Promise<Result<string>> {
  const { data, error } = await getSupabaseClient().rpc('diary_create_workspace', { p_name: name })
  if (error) return { error: error.message }
  return { data: data as string }
}

export async function rootNoteId(workspaceId: string): Promise<Result<string>> {
  const { data, error } = await getSupabaseClient()
    .from('diary_notes')
    .select('id')
    .eq('workspace_id', workspaceId)
    .is('parent_id', null)
    .single()
  if (error) return { error: error.message }
  return { data: data.id as string }
}

export async function loadNote(id: string): Promise<Result<{ note: Note; children: NoteLink[] }>> {
  const db = getSupabaseClient()
  const [noteRes, childrenRes] = await Promise.all([
    db.from('diary_notes').select('id, workspace_id, parent_id, title, html').eq('id', id).single(),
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
      },
      children: childrenRes.data ?? [],
    },
  }
}

export async function createNote(parent: Note, title: string): Promise<Result<string>> {
  const db = getSupabaseClient()
  const { data: auth } = await db.auth.getSession()
  const userId = auth.session?.user.id
  if (!userId) return { error: 'Not signed in' }
  const { data, error } = await db
    .from('diary_notes')
    .insert({
      user_id: userId,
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

export async function saveNote(
  id: string,
  changes: { title?: string; html?: string },
): Promise<string | null> {
  const { error } = await getSupabaseClient()
    .from('diary_notes')
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq('id', id)
  return error ? error.message : null
}

/** Also removes the notes inside it (the database cascades). */
export async function deleteNote(id: string): Promise<string | null> {
  const { error } = await getSupabaseClient().from('diary_notes').delete().eq('id', id)
  return error ? error.message : null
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
