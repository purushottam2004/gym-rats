import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseLiveActivityEnabled } from './liveActivityPreference.ts'
import {
  activeRoles,
  directChildren,
  dueThreads,
  hasChildren,
  primaryRole,
  roleIsUsed,
  roleNameTaken,
  rolesOnKey,
  textError,
  threadTree,
  threadsForRoles,
  tickedRoles,
  threadsEmptyMessage,
  visibleThreads,
  type Role,
  type Thread,
} from './model.ts'

const roles: Role[] = [
  {
    id: 'eng',
    name: 'Engineer',
    active: true,
    isPrimary: true,
    description: '',
    imagePath: null,
    archived: false,
  },
  {
    id: 'study',
    name: 'Student',
    active: false,
    isPrimary: false,
    description: '',
    imagePath: null,
    archived: false,
  },
  {
    id: 'founder',
    name: 'Founder',
    active: true,
    isPrimary: false,
    description: '',
    imagePath: null,
    archived: false,
  },
  {
    id: 'old',
    name: 'Old hat',
    active: true,
    isPrimary: false,
    description: '',
    imagePath: null,
    archived: true,
  },
]

function thread(partial: Partial<Thread> & Pick<Thread, 'id' | 'name'>): Thread {
  return {
    parentId: null,
    status: 'doing',
    touchedAt: '2026-12-01T00:00:00.000Z',
    roleIds: ['eng'],
    latestEntry: null,
    chapterId: null,
    dueOn: null,
    dueTime: null,
    remindEnabled: false,
    remindEveryMinutes: null,
    ...partial,
  }
}

describe('textError', () => {
  it('rejects blank and overlong text', () => {
    assert.equal(textError('   ', 'A role name', 200), 'A role name must contain text')
    assert.equal(textError('ok', 'A role name', 200), null)
    assert.match(textError('abcd', 'A log entry', 3) ?? '', /at most 3/)
  })
})

describe('roles', () => {
  it('lists active roles alphabetically', () => {
    assert.deepEqual(
      activeRoles(roles).map((role) => role.name),
      ['Engineer', 'Founder'],
    )
  })

  it('returns the primary active role only', () => {
    assert.equal(primaryRole(roles)?.id, 'eng')
    assert.equal(
      primaryRole(roles.map((role) => ({ ...role, isPrimary: false }))),
      null,
    )
  })

  it('treats role names as the same ignoring case', () => {
    assert.equal(roleNameTaken(roles, ' engineer '), true)
    assert.equal(roleNameTaken(roles, 'engineer', 'eng'), false)
    assert.equal(roleNameTaken(roles, 'cook'), false)
  })
})

describe('visibleThreads', () => {
  const threads = [
    thread({ id: 'old', name: 'Old', touchedAt: '2026-12-01T00:00:00.000Z', status: 'doing' }),
    thread({
      id: 'new',
      name: 'New',
      touchedAt: '2026-12-02T00:00:00.000Z',
      status: 'blocked',
      roleIds: ['founder'],
    }),
    thread({
      id: 'done',
      name: 'Shipped',
      touchedAt: '2026-12-03T00:00:00.000Z',
      status: 'done',
    }),
    thread({
      id: 'hidden',
      name: 'Class',
      touchedAt: '2026-12-04T00:00:00.000Z',
      status: 'waiting',
      roleIds: ['study'],
    }),
    thread({
      id: 'child',
      name: 'Child',
      parentId: 'old',
      touchedAt: '2026-12-05T00:00:00.000Z',
      status: 'doing',
      roleIds: ['study', 'eng'],
    }),
  ]

  it('shows the working union of active roles, newest touch first', () => {
    assert.deepEqual(
      visibleThreads(threads, roles, 'working').map((item) => item.id),
      ['child', 'new', 'old'],
    )
  })

  it('shows done threads for active roles only', () => {
    assert.deepEqual(
      visibleThreads(threads, roles, 'done').map((item) => item.id),
      ['done'],
    )
  })
})

describe('children and delete guards', () => {
  const threads = [
    thread({ id: 'parent', name: 'Parent', roleIds: ['eng'] }),
    thread({
      id: 'child',
      name: 'Child',
      parentId: 'parent',
      status: 'done',
      roleIds: ['study'],
      touchedAt: '2026-12-02T00:00:00.000Z',
    }),
    thread({
      id: 'older',
      name: 'Older child',
      parentId: 'parent',
      touchedAt: '2026-12-01T00:00:00.000Z',
    }),
  ]

  it('lists every direct child by last touch, including done and inactive roles', () => {
    assert.deepEqual(
      directChildren(threads, 'parent').map((item) => item.id),
      ['child', 'older'],
    )
  })

  it('blocks delete when a child or a role link exists', () => {
    assert.equal(hasChildren(threads, 'parent'), true)
    assert.equal(hasChildren(threads, 'child'), false)
    assert.equal(roleIsUsed(threads, 'study'), true)
    assert.equal(roleIsUsed(threads, 'missing'), false)
  })
})

describe('threadsEmptyMessage', () => {
  it('explains no roles, all off, and done threads', () => {
    assert.equal(
      threadsEmptyMessage({ roles: [], tickedCount: 0, mode: 'working', workingCount: 0, doneCount: 0 }),
      'Add a role on the Roles tab.',
    )
    assert.equal(
      threadsEmptyMessage({
        roles: [
          {
            id: 'a',
            name: 'A',
            active: false,
            isPrimary: false,
            description: '',
            imagePath: null,
            archived: false,
          },
        ],
        tickedCount: 0,
        mode: 'working',
        workingCount: 0,
        doneCount: 4,
      }),
      'Tick a role to see its threads.',
    )
    assert.equal(
      threadsEmptyMessage({
        roles: [
          {
            id: 'a',
            name: 'A',
            active: true,
            isPrimary: false,
            description: '',
            imagePath: null,
            archived: false,
          },
        ],
        tickedCount: 1,
        mode: 'working',
        workingCount: 0,
        doneCount: 2,
      }),
      'Done threads are under Done.',
    )
    assert.equal(
      threadsEmptyMessage({
        roles: [
          {
            id: 'a',
            name: 'A',
            active: true,
            isPrimary: false,
            description: '',
            imagePath: null,
            archived: false,
          },
        ],
        tickedCount: 1,
        mode: 'working',
        workingCount: 1,
        doneCount: 2,
      }),
      null,
    )
  })
})

describe('parseLiveActivityEnabled', () => {
  it('is on by default', () => {
    assert.equal(parseLiveActivityEnabled(null), true)
    assert.equal(parseLiveActivityEnabled(undefined), true)
    assert.equal(parseLiveActivityEnabled(''), true)
  })

  it('reads the saved choice', () => {
    assert.equal(parseLiveActivityEnabled('on'), true)
    assert.equal(parseLiveActivityEnabled('off'), false)
  })
})

function make(id: string, extra: Partial<Thread> = {}): Thread {
  return {
    id,
    parentId: null,
    name: id,
    status: 'doing',
    touchedAt: '2026-01-01T00:00:00Z',
    roleIds: ['eng'],
    latestEntry: null,
    chapterId: null,
    dueOn: null,
    dueTime: null,
    remindEnabled: false,
    remindEveryMinutes: null,
    ...extra,
  }
}

describe('threadTree', () => {
  const listed = [
    make('old', { touchedAt: '2026-01-02T00:00:00Z' }),
    make('parent'),
    make('child', { parentId: 'parent', touchedAt: '2026-01-03T00:00:00Z' }),
    make('grandchild', { parentId: 'child' }),
    make('orphan', { parentId: 'not-listed' }),
  ]

  it('nests children and sorts by the latest touch below each thread', () => {
    assert.deepEqual(
      threadTree(listed, new Set()).map((row) => [row.thread.id, row.depth, row.childCount]),
      [
        ['parent', 0, 1],
        ['child', 1, 1],
        ['grandchild', 2, 0],
        ['old', 0, 0],
        ['orphan', 0, 0],
      ],
    )
  })

  it('hides everything below a collapsed thread', () => {
    const rows = threadTree(listed, new Set(['parent']))
    assert.deepEqual(rows.map((row) => row.thread.id), ['parent', 'old', 'orphan'])
    assert.equal(rows[0].expanded, false)
  })
})

describe('dueThreads', () => {
  it('splits overdue from later today and drops done, future and switched-off threads', () => {
    const due = dueThreads(
      [
        make('later', { dueOn: '2026-03-10', dueTime: '18:00' }),
        make('passed', { dueOn: '2026-03-10', dueTime: '08:00' }),
        make('yesterday', { dueOn: '2026-03-09', dueTime: '23:00' }),
        make('tomorrow', { dueOn: '2026-03-11', dueTime: '01:00' }),
        make('finished', { dueOn: '2026-03-09', status: 'done' }),
        make('off', { dueOn: '2026-03-09', roleIds: ['study'] }),
        make('undated'),
      ],
      roles,
      '2026-03-10',
      '12:00',
    )
    assert.deepEqual(due.overdue.map((thread) => thread.id), ['yesterday', 'passed'])
    assert.deepEqual(due.dueToday.map((thread) => thread.id), ['later'])
  })
})

describe('role filter', () => {
  it('starts on the roles that are on', () => {
    assert.deepEqual([...tickedRoles(roles, null)].sort(), ['eng', 'founder'])
  })

  it('keeps a choice only while the same roles are on', () => {
    const filter = { onKey: rolesOnKey(roles), ids: ['study'] }
    assert.deepEqual([...tickedRoles(roles, filter)], ['study'])
    const switched = roles.map((role) => (role.id === 'study' ? { ...role, active: true } : role))
    assert.deepEqual([...tickedRoles(switched, filter)].sort(), ['eng', 'founder', 'study'])
  })

  it('lists threads of ticked roles that are off', () => {
    const listed = threadsForRoles([make('a', { roleIds: ['study'] }), make('b')], new Set(['study']), 'working')
    assert.deepEqual(listed.map((thread) => thread.id), ['a'])
  })
})
