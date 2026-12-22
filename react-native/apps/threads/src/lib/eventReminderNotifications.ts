/**
 * Device-local calendar event reminders via expo-notifications (not remote push).
 * Safe no-op on web / binaries without the native module.
 */
import { Platform } from 'react-native'
import { planEventReminders, type CalendarEvent } from './calendar'

const ANDROID_EVENT_CHANNEL = 'event-reminders'
const EVENT_ID_PREFIX = 'event:'

async function replaceSchedule(events: CalendarEvent[]): Promise<void> {
  if (Platform.OS === 'web') return
  try {
    const Notifications = await import('expo-notifications')
    const fires = planEventReminders(events, new Date())

    if (fires.length > 0) {
      let permission = await Notifications.getPermissionsAsync()
      const provisional = Notifications.IosAuthorizationStatus.PROVISIONAL
      if (!permission.granted && permission.ios?.status !== provisional) {
        permission = await Notifications.requestPermissionsAsync()
      }
      if (!permission.granted && permission.ios?.status !== provisional) return
    }

    const scheduled = await Notifications.getAllScheduledNotificationsAsync()
    await Promise.all(
      scheduled
        .filter((item) => item.identifier.startsWith(EVENT_ID_PREFIX))
        .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
    )
    if (fires.length === 0) return

    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    })
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_EVENT_CHANNEL, {
        name: 'Calendar reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      })
    }

    for (const fire of fires) {
      try {
        await Notifications.scheduleNotificationAsync({
          identifier: fire.identifier,
          content: {
            title: fire.title,
            body: fire.body,
            sound: true,
            data: { eventId: fire.eventId, kind: 'event-reminder' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: fire.date,
            ...(Platform.OS === 'android' ? { channelId: ANDROID_EVENT_CHANNEL } : {}),
          },
        })
      } catch {
        // One failed schedule must not abort the rest.
      }
    }
  } catch {
    // Missing native module — ignore.
  }
}

let queue: Promise<void> = Promise.resolve()

/** Replace all event reminder schedules. Runs one at a time so a stale pass cannot win. */
export function syncEventReminderNotifications(events: CalendarEvent[]): Promise<void> {
  queue = queue.then(() => replaceSchedule(events))
  return queue
}
