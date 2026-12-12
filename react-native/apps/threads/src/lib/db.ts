import { getSupabaseClient } from '@rn/auth'
import {
  isThreadStatus,
  type LogEntry,
  type Role,
  type Thread,
  type ThreadStatus,
} from './model'

type RoleRow = {
  id: string
  name: string
  active: boolean
  is_primary: boolean
  description: string | null
  image_path: string | null
  archived: boolean
  created_at: string
}

type ThreadRow = {
  id: string
  parent_id: string | null
  name: string
  status: string
  touched_at: string
  chapter_id: string | null
  due_on: string | null
  due_time: string | null
  remind_enabled: boolean
  remind_every_minutes: number | null
}

type LinkRow = {
  thread_id: string
  role_id: string
}

type EntryRow = {
  id: string
  thread_id: string
  body: string
  updated_at: string
}

function message(error: { message: string } | null, fallback: string): string | null {
  if (!error) return null
  return error.message || fallback
}

export async function loadWorkspace(): Promise<{ roles: Role[]; threads: Thread[] } | { error: string }> {
  const db = getSupabaseClient()
  const [rolesRes, threadsRes, linksRes, entriesRes] = await Promise.all([
    db
      .from('threads_roles')
      .select('id, name, active, is_primary, description, image_path, archived, created_at'),
    db
      .from('threads')
      .select(
        'id, parent_id, name, status, touched_at, chapter_id, due_on, due_time, remind_enabled, remind_every_minutes',
      ),
    db.from('threads_role_links').select('thread_id, role_id'),
    db.from('threads_entries').select('thread_id, body, updated_at').order('updated_at', { ascending: false }),
  ])
  const failed = rolesRes.error ?? threadsRes.error ?? linksRes.error ?? entriesRes.error
  if (failed) return { error: failed.message }

  const links = (linksRes.data ?? []) as LinkRow[]
  const latestByThread = new Map<string, string>()
  for (const row of (entriesRes.data ?? []) as Pick<EntryRow, 'thread_id' | 'body' | 'updated_at'>[]) {
    if (!latestByThread.has(row.thread_id)) latestByThread.set(row.thread_id, row.body)
  }
  const roles = ((rolesRes.data ?? []) as RoleRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    active: row.active,
    isPrimary: Boolean(row.is_primary),
    description: row.description ?? '',
    imagePath: row.image_path,
    archived: row.archived,
  }))
  const threads = ((threadsRes.data ?? []) as ThreadRow[]).flatMap((row) => {
    if (!isThreadStatus(row.status)) return []
    const dueTimeRaw = row.due_time
    return [
      {
        id: row.id,
        parentId: row.parent_id,
        name: row.name,
        status: row.status,
        touchedAt: row.touched_at,
        roleIds: links.filter((link) => link.thread_id === row.id).map((link) => link.role_id),
        latestEntry: latestByThread.get(row.id) ?? null,
        chapterId: row.chapter_id,
        dueOn: row.due_on,
        dueTime: dueTimeRaw ? String(dueTimeRaw).slice(0, 5) : null,
        remindEnabled: Boolean(row.remind_enabled),
        remindEveryMinutes:
          row.remind_every_minutes == null ? null : Number(row.remind_every_minutes),
      },
    ]
  })
  return { roles, threads }
}

export async function loadEntries(threadId: string): Promise<{ entries: LogEntry[] } | { error: string }> {
  const { data, error } = await getSupabaseClient()
    .from('threads_entries')
    .select('id, thread_id, body, updated_at')
    .eq('thread_id', threadId)
    .order('updated_at', { ascending: false })
  if (error) return { error: error.message }
  const entries = ((data ?? []) as EntryRow[]).map((row) => ({
    id: row.id,
    threadId: row.thread_id,
    body: row.body,
    savedAt: row.updated_at,
  }))
  return { entries }
}

async function call(fn: string, args: Record<string, unknown>, fallback: string): Promise<string | null> {
  const { error } = await getSupabaseClient().rpc(fn, args)
  return message(error, fallback)
}

export function createRole(name: string) {
  return call('threads_create_role', { p_name: name }, 'Could not add the role')
}

export function saveRole(id: string, name: string, description: string) {
  return call(
    'threads_save_role',
    { p_id: id, p_name: name, p_description: description },
    'Could not save the role',
  )
}

export function setRoleImage(id: string, path: string | null) {
  return call('threads_set_role_image', { p_id: id, p_path: path }, 'Could not save the photo')
}

export function setRoleArchived(id: string, archived: boolean) {
  return call(
    'threads_set_role_archived',
    { p_id: id, p_archived: archived },
    'Could not update the role',
  )
}

export async function uploadRoleImage(roleId: string, uri: string): Promise<{ path: string } | { error: string }> {
  try {
    const response = await fetch(uri)
    const bytes = await response.arrayBuffer()
    const path = `${roleId}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}.jpg`
    const { error } = await getSupabaseClient().storage.from('role-images').upload(path, bytes, {
      contentType: 'image/jpeg',
      upsert: false,
    })
    if (error) return { error: error.message }
    return { path }
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not upload the photo' }
  }
}

export function roleImageUrl(path: string | null): string | null {
  return storageImageUrl('role-images', path)
}

export function storageImageUrl(bucket: string, path: string | null): string | null {
  if (!path) return null
  return getSupabaseClient().storage.from(bucket).getPublicUrl(path).data.publicUrl
}

export async function loadAccountProfile(
  userId: string,
): Promise<{ displayName: string | null; avatarPath: string | null } | { error: string }> {
  const { data, error } = await getSupabaseClient()
    .from('users')
    .select('display_name, avatar_path')
    .eq('id', userId)
    .maybeSingle()
  if (error) return { error: error.message }
  const row = data as { display_name: string | null; avatar_path: string | null } | null
  return {
    displayName: row?.display_name ?? null,
    avatarPath: row?.avatar_path ?? null,
  }
}

export function setRoleActive(id: string, active: boolean) {
  return call('threads_set_role_active', { p_id: id, p_active: active }, 'Could not update the role')
}

export function setRolePrimary(id: string) {
  return call('threads_set_role_primary', { p_id: id }, 'Could not set the primary role')
}

export function deleteRole(id: string) {
  return call('threads_delete_role', { p_id: id }, 'Could not delete the role')
}

export async function createThread(input: {
  name: string
  roleIds: string[]
  parentId: string | null
  note: string
}): Promise<{ id: string } | { error: string }> {
  const { data, error } = await getSupabaseClient().rpc('threads_create', {
    p_name: input.name,
    p_role_ids: input.roleIds,
    p_parent_id: input.parentId,
    p_note: input.note.trim() ? input.note : null,
  })
  if (error) return { error: error.message }
  if (typeof data !== 'string') return { error: 'Could not add the thread' }
  return { id: data }
}

export function renameThread(id: string, name: string) {
  return call('threads_rename', { p_id: id, p_name: name }, 'Could not rename the thread')
}

export function setThreadStatus(id: string, status: ThreadStatus) {
  return call('threads_set_status', { p_id: id, p_status: status }, 'Could not update the status')
}

export function setThreadRoles(id: string, roleIds: string[]) {
  return call('threads_set_roles', { p_id: id, p_role_ids: roleIds }, 'Could not update the roles')
}

export function addEntry(threadId: string, body: string) {
  return call('threads_add_entry', { p_thread_id: threadId, p_body: body }, 'Could not add the log entry')
}

export function editEntry(id: string, body: string) {
  return call('threads_edit_entry', { p_id: id, p_body: body }, 'Could not edit the log entry')
}

export function deleteThread(id: string) {
  return call('threads_delete_thread', { p_id: id }, 'Could not delete the thread')
}

export type BookOption = {
  id: string
  title: string
  author: string | null
}

export type ChapterOption = {
  id: string
  bookId: string
  title: string
  sortOrder: number
  completedAt: string | null
}

export async function loadBooks(): Promise<
  { books: BookOption[]; chapters: ChapterOption[] } | { error: string }
> {
  const db = getSupabaseClient()
  const [booksRes, chaptersRes] = await Promise.all([
    db.from('books').select('id, title, author, sort_order').order('sort_order'),
    db.from('book_chapters').select('id, book_id, title, sort_order, completed_at').order('sort_order'),
  ])
  const failed = booksRes.error ?? chaptersRes.error
  if (failed) return { error: failed.message }
  const books = ((booksRes.data ?? []) as { id: string; title: string; author: string | null }[]).map(
    (row) => ({
      id: row.id,
      title: row.title,
      author: row.author,
    }),
  )
  const chapters = (
    (chaptersRes.data ?? []) as {
      id: string
      book_id: string
      title: string
      sort_order: number
      completed_at: string | null
    }[]
  ).map((row) => ({
    id: row.id,
    bookId: row.book_id,
    title: row.title,
    sortOrder: row.sort_order,
    completedAt: row.completed_at,
  }))
  return { books, chapters }
}

export function setThreadChapter(threadId: string, chapterId: string | null) {
  return call(
    'threads_set_chapter',
    { p_id: threadId, p_chapter_id: chapterId },
    'Could not connect the chapter',
  )
}

export function setThreadDeadline(input: {
  id: string
  dueOn: string | null
  dueTime: string | null
  remindEnabled: boolean
  remindEveryMinutes: number | null
}) {
  return call(
    'threads_set_deadline',
    {
      p_id: input.id,
      p_due_on: input.dueOn,
      p_due_time: input.dueTime,
      p_remind_enabled: input.remindEnabled,
      p_remind_every_minutes: input.remindEveryMinutes,
    },
    'Could not save the deadline',
  )
}
