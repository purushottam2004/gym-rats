/**
 * Device-local Thread deadline reminders via expo-notifications (not remote push).
 * Safe no-op on web / binaries without the native module.
 */
import { Platform } from 'react-native'
import { localDate } from './localDate'
import type { Thread } from './model'
import { planThreadReminderFires } from './threadReminders'

const ANDROID_THREAD_CHANNEL = 'thread-reminders'
const THREAD_ID_PREFIX = 'thread:'

async function ensurePermission(
  Notifications: typeof import('expo-notifications'),
): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync()
  if (
    current.granted ||
    current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  ) {
    return true
  }
  const asked = await Notifications.requestPermissionsAsync()
  return (
    asked.granted || asked.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  )
}

async function ensureHandlerAndChannel(
  Notifications: typeof import('expo-notifications'),
): Promise<void> {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_THREAD_CHANNEL, {
      name: 'Thread reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    })
  }
}

export async function cancelAllThreadReminderNotifications(): Promise<void> {
  if (Platform.OS === 'web') return
  try {
    const Notifications = await import('expo-notifications')
    const scheduled = await Notifications.getAllScheduledNotificationsAsync()
    await Promise.all(
      scheduled
        .filter((item) => item.identifier.startsWith(THREAD_ID_PREFIX))
        .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
    )
  } catch {
    // Missing native module or permission — ignore.
  }
}

/** Replace all Thread deadline reminder schedules from the workspace. */
export async function syncThreadReminderNotifications(input: {
  threads: Thread[]
  now?: Date
  today?: string
}): Promise<void> {
  if (Platform.OS === 'web') return

  try {
    const Notifications = await import('expo-notifications')
    const now = input.now ?? new Date()
    const today = input.today ?? localDate()
    const candidates = input.threads.filter(
      (thread) =>
        thread.status !== 'done' &&
        thread.remindEnabled &&
        thread.dueOn &&
        thread.dueTime,
    )

    if (candidates.length > 0) {
      const permitted = await ensurePermission(Notifications)
      if (!permitted) return
    }

    await cancelAllThreadReminderNotifications()
    if (candidates.length === 0) return

    await ensureHandlerAndChannel(Notifications)

    for (const thread of candidates) {
      if (!thread.dueOn || !thread.dueTime) continue
      const fires = planThreadReminderFires({
        threadId: thread.id,
        settings: {
          remind_enabled: thread.remindEnabled,
          remind_every_minutes: thread.remindEveryMinutes,
        },
        dueOn: thread.dueOn,
        dueTime: thread.dueTime,
        completed: thread.status === 'done',
        now,
        today,
      })
      for (const fire of fires) {
        try {
          await Notifications.scheduleNotificationAsync({
            identifier: fire.identifier,
            content: {
              title: thread.name,
              body:
                fire.index > 0
                  ? 'Still open — mark it Done when finished.'
                  : `Due ${thread.dueTime.slice(0, 5)}`,
              sound: true,
              data: { threadId: thread.id, day: fire.day, kind: 'thread-reminder' },
              ...(Platform.OS === 'android' ? { channelId: ANDROID_THREAD_CHANNEL } : null),
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: fire.date,
              ...(Platform.OS === 'android' ? { channelId: ANDROID_THREAD_CHANNEL } : {}),
            },
          })
        } catch {
          // One failed schedule must not abort the rest.
        }
      }
    }
  } catch {
    // Missing native module — ignore.
  }
}
