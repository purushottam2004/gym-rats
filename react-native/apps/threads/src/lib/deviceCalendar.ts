/**
 * Read-only view of the phone's calendars (Google, Outlook, iCloud accounts added in Settings).
 * No-op on web.
 */
import { Platform } from 'react-native'
import { fromDeviceEvent, type DeviceEvent } from './calendar'

export type DeviceCalendarResult =
  | { access: 'granted'; events: DeviceEvent[] }
  | { access: 'denied' | 'unavailable' | 'failed'; events: DeviceEvent[] }

/** Events touching the days `from` to `to` (YYYY-MM-DD). Asks for access the first time. */
export async function loadDeviceEvents(from: string, to: string): Promise<DeviceCalendarResult> {
  if (Platform.OS === 'web') return { access: 'unavailable', events: [] }
  try {
    const Calendar = await import('expo-calendar')
    let permission = await Calendar.getCalendarPermissions()
    if (!permission.granted && permission.canAskAgain) {
      permission = await Calendar.requestCalendarPermissions()
    }
    if (!permission.granted) return { access: 'denied', events: [] }

    const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT)
    if (calendars.length === 0) return { access: 'granted', events: [] }
    const found = await Calendar.listEvents(
      calendars,
      new Date(`${from}T00:00:00`),
      new Date(`${to}T23:59:59`),
    )
    const byId = new Map(calendars.map((calendar) => [calendar.id, calendar]))
    const events = found
      .filter((event) => String(event.status).toLowerCase() !== 'canceled')
      .map((event) => {
        const calendar = byId.get(event.calendarId)
        return fromDeviceEvent(
          event,
          { name: calendar?.title ?? 'iPhone', color: calendar?.color ?? null },
          Platform.OS === 'android',
        )
      })
    return { access: 'granted', events }
  } catch {
    return { access: 'failed', events: [] }
  }
}
