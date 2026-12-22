import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { useAuth } from '@rn/auth'
import type { CalendarEvent } from '../lib/calendar'
import { syncEventReminderNotifications } from '../lib/eventReminderNotifications'
import { loadEvents } from '../lib/eventsDb'

type CalendarContextValue = {
  ready: boolean
  error: string | null
  events: CalendarEvent[]
  refresh: () => Promise<void>
}

const CalendarContext = createContext<CalendarContextValue | null>(null)

/** Kept apart from threads so a calendar load error never blanks the other tabs. */
export function CalendarProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user?.id ?? null
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [events, setEvents] = useState<CalendarEvent[]>([])

  const refresh = useCallback(async () => {
    if (!userId) return
    const result = await loadEvents()
    if ('error' in result) {
      // Keep what is already scheduled on the phone when the load fails.
      setError(result.error)
    } else {
      setError(null)
      setEvents(result.events)
      void syncEventReminderNotifications(result.events)
    }
    setLoadedFor(userId)
  }, [userId])

  useEffect(() => {
    if (!userId) {
      void syncEventReminderNotifications([])
      return
    }
    void Promise.resolve().then(refresh)
    // Reopening the app tops up reminders for repeating events.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh()
    })
    return () => subscription.remove()
  }, [userId, refresh])

  const value = useMemo<CalendarContextValue>(() => {
    if (!userId) return { ready: true, error: null, events: [], refresh }
    if (loadedFor !== userId) return { ready: false, error: null, events: [], refresh }
    return { ready: true, error, events, refresh }
  }, [userId, loadedFor, error, events, refresh])

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>
}

export function useCalendar(): CalendarContextValue {
  const value = useContext(CalendarContext)
  if (!value) throw new Error('useCalendar must be used inside CalendarProvider')
  return value
}
