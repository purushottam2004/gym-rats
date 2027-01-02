/**
 * Keep a Live Activity / Dynamic Island presentation in sync with the primary role.
 * Soft-fails on web, Android, and Release binaries that predate expo-widgets.
 */
import * as Linking from 'expo-linking'
import { Platform } from 'react-native'
import { loadLiveActivityEnabled } from './liveActivityPreference'
import { primaryRole, type Role } from './model'

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000

function staleDate(from = new Date()): Date {
  return new Date(from.getTime() + EIGHT_HOURS_MS)
}

// ActivityKit calls are async. Run them one at a time so an `end` from a
// signed-out render cannot land after the `start` that follows it.
let queue: Promise<void> = Promise.resolve()

function enqueue(task: () => Promise<void>): Promise<void> {
  queue = queue.then(task).catch((error: unknown) => {
    console.warn('[threads] Live Activity failed:', error instanceof Error ? error.message : error)
  })
  return queue
}

async function loadFactory() {
  return (await import('../widgets/PrimaryRoleLiveActivity')).default
}

export function syncPrimaryRoleLiveActivity(roles: Role[]): Promise<void> {
  if (Platform.OS !== 'ios') return Promise.resolve()

  return enqueue(async () => {
    const PrimaryRoleLiveActivity = await loadFactory()
    const instances = PrimaryRoleLiveActivity.getInstances()
    const primary = loadLiveActivityEnabled() ? primaryRole(roles) : null

    if (!primary) {
      await Promise.all(instances.map((instance) => instance.end('immediate')))
      return
    }

    const props = { roleName: primary.name, subtitle: 'Primary role' }
    const nextStale = staleDate()

    if (instances.length === 0) {
      PrimaryRoleLiveActivity.start(props, Linking.createURL('roles'), nextStale)
      return
    }

    const [first, ...extras] = instances
    await first.update(props, nextStale)
    await Promise.all(extras.map((instance) => instance.end('immediate')))
  })
}

export function endPrimaryRoleLiveActivity(): Promise<void> {
  if (Platform.OS !== 'ios') return Promise.resolve()

  return enqueue(async () => {
    const PrimaryRoleLiveActivity = await loadFactory()
    const instances = PrimaryRoleLiveActivity.getInstances()
    await Promise.all(instances.map((instance) => instance.end('immediate')))
  })
}
