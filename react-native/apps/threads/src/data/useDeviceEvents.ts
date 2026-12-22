import { useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { loadDeviceEvents, type DeviceCalendarResult } from '../lib/deviceCalendar'

const EMPTY: DeviceCalendarResult = { access: 'unavailable', events: [] }

/** Phone calendar events for the visible days, re-read on focus and when the app comes back. */
export function useDeviceEvents(from: string, to: string) {
  const [result, setResult] = useState<DeviceCalendarResult>(EMPTY)
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const request = ++latest.current
    const next = await loadDeviceEvents(from, to)
    // A slower, older month must not replace a newer one.
    if (request === latest.current) setResult(next)
  }, [from, to])

  useFocusEffect(
    useCallback(() => {
      void reload()
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') void reload()
      })
      return () => subscription.remove()
    }, [reload]),
  )

  return { ...result, reload }
}
