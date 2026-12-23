export const THREAD_STATUSES = ['doing', 'waiting', 'blocked', 'done'] as const

export type ThreadStatus = (typeof THREAD_STATUSES)[number]

export const STATUS_LABEL: Record<ThreadStatus, string> = {
  doing: 'Doing',
  waiting: 'Waiting',
  blocked: 'Blocked',
  done: 'Done',
}

export const NAME_MAX = 200
export const ENTRY_MAX = 5000
export const DESCRIPTION_MAX = 2000

export type Role = {
  id: string
  name: string
  active: boolean
  /** At most one active role is primary (shown on Dynamic Island). */
  isPrimary: boolean
  description: string
  imagePath: string | null
  archived: boolean
}

export type Thread = {
  id: string
  parentId: string | null
  name: string
  status: ThreadStatus
  touchedAt: string
  roleIds: string[]
  latestEntry: string | null
  chapterId: string | null
  /** YYYY-MM-DD when set with dueTime. */
  dueOn: string | null
  /** HH:MM when set with dueOn. */
  dueTime: string | null
  remindEnabled: boolean
  remindEveryMinutes: number | null
}

export type LogEntry = {
  id: string
  threadId: string
  body: string
  savedAt: string
}

export function isThreadStatus(value: string): value is ThreadStatus {
  return (THREAD_STATUSES as readonly string[]).includes(value)
}

export function textError(value: string, what: string, max: number): string | null {
  const trimmed = value.trim()
  if (!trimmed) return `${what} must contain text`
  if (trimmed.length > max) return `${what} must be at most ${max} characters`
  return null
}

export function optionalTextError(value: string, what: string, max: number): string | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  if (trimmed.length > max) return `${what} must be at most ${max} characters`
  return null
}

export function liveRoles(roles: Role[]): Role[] {
  return roles.filter((role) => !role.archived)
}

export function compareRoleNames(a: Role, b: Role): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
}

export function rolesAlphabetical(roles: Role[]): Role[] {
  return roles.slice().sort(compareRoleNames)
}

export function activeRoles(roles: Role[]): Role[] {
  return rolesAlphabetical(liveRoles(roles).filter((role) => role.active))
}

/** The single primary active role, if any. */
export function primaryRole(roles: Role[]): Role | null {
  return activeRoles(roles).find((role) => role.isPrimary) ?? null
}

/** Roles you can assign. An archived role stays visible only if this thread already has it. */
export function assignableRoles(roles: Role[], selectedIds: string[]): Role[] {
  const selected = new Set(selectedIds)
  return rolesAlphabetical(roles.filter((role) => !role.archived || selected.has(role.id)))
}

export function roleNameTaken(roles: Role[], name: string, exceptId?: string): boolean {
  const key = name.trim().toLowerCase()
  if (!key) return false
  return roles.some((role) => role.id !== exceptId && role.name.trim().toLowerCase() === key)
}

function byTouchDesc(a: Thread, b: Thread): number {
  const byTime = b.touchedAt.localeCompare(a.touchedAt)
  if (byTime !== 0) return byTime
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
}

/** Which of the two halves of the list are ticked. */
export type StatusFilter = { working: boolean; done: boolean }

/** Threads that carry any of these roles and whose status is ticked, newest first. */
export function threadsForRoles(
  threads: Thread[],
  roleIds: ReadonlySet<string>,
  show: StatusFilter,
): Thread[] {
  return threads
    .filter((thread) => thread.roleIds.some((id) => roleIds.has(id)))
    .filter((thread) => (thread.status === 'done' ? show.done : show.working))
    .sort(byTouchDesc)
}

/** The threads of the roles that are on. */
export function visibleThreads(threads: Thread[], roles: Role[], mode: 'working' | 'done'): Thread[] {
  const show = { working: mode === 'working', done: mode === 'done' }
  return threadsForRoles(threads, new Set(activeRoles(roles).map((role) => role.id)), show)
}

/** A role filter the user changed. It holds only while the same roles are on. */
export type RoleFilter = { onKey: string; ids: string[] }

export function rolesOnKey(roles: Role[]): string {
  return activeRoles(roles)
    .map((role) => role.id)
    .sort()
    .join(',')
}

/** Ticked roles: the user's choice, or else the roles that are on. */
export function tickedRoles(roles: Role[], filter: RoleFilter | null): Set<string> {
  if (filter && filter.onKey === rolesOnKey(roles)) return new Set(filter.ids)
  return new Set(activeRoles(roles).map((role) => role.id))
}

export function directChildren(threads: Thread[], parentId: string): Thread[] {
  return threads.filter((thread) => thread.parentId === parentId).sort(byTouchDesc)
}

export type ThreadTreeRow = {
  thread: Thread
  depth: number
  childCount: number
  expanded: boolean
}

/**
 * The listed threads as an indented tree, in display order. A thread whose parent is not listed
 * sits at the top. Siblings sort by the latest touch anywhere below them, so fresh work stays high.
 */
export function threadTree(listed: Thread[], collapsed: ReadonlySet<string>): ThreadTreeRow[] {
  const ids = new Set(listed.map((thread) => thread.id))
  const childrenOf = new Map<string | null, Thread[]>()
  for (const thread of listed) {
    const parent = thread.parentId && ids.has(thread.parentId) ? thread.parentId : null
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), thread])
  }
  const latest = new Map<string, string>()
  function latestTouch(thread: Thread): string {
    const known = latest.get(thread.id)
    if (known) return known
    const value = (childrenOf.get(thread.id) ?? [])
      .map(latestTouch)
      .reduce((a, b) => (a.localeCompare(b) >= 0 ? a : b), thread.touchedAt)
    latest.set(thread.id, value)
    return value
  }
  const rows: ThreadTreeRow[] = []
  function add(parent: string | null, depth: number) {
    const siblings = (childrenOf.get(parent) ?? [])
      .slice()
      .sort((a, b) => latestTouch(b).localeCompare(latestTouch(a)) || byTouchDesc(a, b))
    for (const thread of siblings) {
      const childCount = childrenOf.get(thread.id)?.length ?? 0
      const expanded = childCount > 0 && !collapsed.has(thread.id)
      rows.push({ thread, depth, childCount, expanded })
      if (expanded) add(thread.id, depth + 1)
    }
  }
  add(null, 0)
  return rows
}

/**
 * Unfinished threads of the roles that are on whose deadline is today or earlier, soonest first.
 * `today` is YYYY-MM-DD and `time` is HH:MM, both on the device clock.
 */
export function dueThreads(
  threads: Thread[],
  roles: Role[],
  today: string,
  time: string,
): { overdue: Thread[]; dueToday: Thread[] } {
  const key = (thread: Thread) => `${thread.dueOn} ${thread.dueTime ?? '23:59'}`
  const due = visibleThreads(threads, roles, 'working')
    .filter((thread) => thread.dueOn != null && thread.dueOn <= today)
    .sort((a, b) => key(a).localeCompare(key(b)))
  const now = `${today} ${time}`
  return {
    overdue: due.filter((thread) => key(thread) < now),
    dueToday: due.filter((thread) => key(thread) >= now),
  }
}

export function hasChildren(threads: Thread[], threadId: string): boolean {
  return threads.some((thread) => thread.parentId === threadId)
}

export function roleIsUsed(threads: Thread[], roleId: string): boolean {
  return threads.some((thread) => thread.roleIds.includes(roleId))
}

export function threadsEmptyMessage(input: {
  roles: Role[]
  tickedCount: number
  show: StatusFilter
  shownCount: number
  /** Done threads of the ticked roles, listed or not. */
  doneCount: number
}): string | null {
  if (liveRoles(input.roles).length === 0) return 'Add a role on the Roles tab.'
  if (input.tickedCount === 0) return 'Tick a role to see its threads.'
  if (!input.show.working && !input.show.done) return 'Tick Working or Done to see threads.'
  if (input.shownCount > 0) return null
  if (!input.show.done && input.doneCount > 0) return 'Tick Done to see done threads.'
  return 'No threads match these filters.'
}

export function roleNames(roles: Role[], roleIds: string[]): string[] {
  const names = roleIds
    .map((id) => roles.find((role) => role.id === id)?.name)
    .filter((name): name is string => Boolean(name))
  return names.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
}

/** As short as it can be and still be clear: a time today, then a day. */
export function formatShortTime(iso: string, now: Date = new Date(), locale?: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })
  }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return date.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  })
}

export function formatLocalDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
