/**
 * Keep a Live Activity / Dynamic Island presentation in sync with the primary role.
 * Soft-fails on web, Android, and Release binaries that predate expo-widgets.
 */
import { Platform } from 'react-native'
import { primaryRole, type Role } from './model'

const EIGHT_HOURS_MS = 8 * 60 * 60 * 1000

function staleDate(from = new Date()): Date {
  return new Date(from.getTime() + EIGHT_HOURS_MS)
}

export async function syncPrimaryRoleLiveActivity(roles: Role[]): Promise<void> {
  if (Platform.OS !== 'ios') return

  try {
    const PrimaryRoleLiveActivity = (await import('../widgets/PrimaryRoleLiveActivity')).default
    const primary = primaryRole(roles)
    const instances = PrimaryRoleLiveActivity.getInstances()

    if (!primary) {
      await Promise.all(instances.map((instance) => instance.end('immediate')))
      return
    }

    const props = {
      roleName: primary.name,
      subtitle: 'Primary role',
    }
    const url = 'threads://roles'
    const nextStale = staleDate()

    if (instances.length === 0) {
      PrimaryRoleLiveActivity.start(props, url, nextStale)
      return
    }

    const [first, ...extras] = instances
    await first.update(props, nextStale)
    await Promise.all(extras.map((instance) => instance.end('immediate')))
  } catch {
    // Missing native module / ActivityKit unavailable — leave the app usable.
  }
}

export async function endPrimaryRoleLiveActivity(): Promise<void> {
  if (Platform.OS !== 'ios') return
  try {
    const PrimaryRoleLiveActivity = (await import('../widgets/PrimaryRoleLiveActivity')).default
    const instances = PrimaryRoleLiveActivity.getInstances()
    await Promise.all(instances.map((instance) => instance.end('immediate')))
  } catch {
    // Ignore.
  }
}
