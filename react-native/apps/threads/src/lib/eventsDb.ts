import { getSupabaseClient } from '@rn/auth'
import { isRepeat, type CalendarEvent } from './calendar'

type EventRow = {
  id: string
  title: string
  notes: string
  starts_on: string
  ends_on: string
  start_time: string | null
  end_time: string | null
  repeat: string
  repeat_until: string | null
  remind_minutes: number | null
}

/** Supabase returns at most this many rows per request. */
const PAGE = 1000

export async function loadEvents(): Promise<{ events: CalendarEvent[] } | { error: string }> {
  const rows: EventRow[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await getSupabaseClient()
      .from('threads_events')
      .select(
        'id, title, notes, starts_on, ends_on, start_time, end_time, repeat, repeat_until, remind_minutes',
      )
      .order('starts_on')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) return { error: error.message }
    const page = (data ?? []) as EventRow[]
    rows.push(...page)
    if (page.length < PAGE) break
  }
  const events = rows.map((row) => ({
    id: row.id,
    title: row.title,
    notes: row.notes,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    startTime: row.start_time ? row.start_time.slice(0, 5) : null,
    endTime: row.end_time ? row.end_time.slice(0, 5) : null,
    repeat: isRepeat(row.repeat) ? row.repeat : ('never' as const),
    repeatUntil: row.repeat_until,
    remindMinutes: row.remind_minutes,
  }))
  return { events }
}

export async function saveEvent(
  id: string | null,
  event: Omit<CalendarEvent, 'id'>,
): Promise<string | null> {
  const { error } = await getSupabaseClient().rpc('threads_save_event', {
    p_id: id,
    p_title: event.title,
    p_notes: event.notes,
    p_starts_on: event.startsOn,
    p_ends_on: event.endsOn,
    p_start_time: event.startTime,
    p_end_time: event.endTime,
    p_repeat: event.repeat,
    p_repeat_until: event.repeatUntil,
    p_remind_minutes: event.remindMinutes,
  })
  return error ? error.message || 'Could not save the event' : null
}

export async function deleteEvent(id: string): Promise<string | null> {
  const { error } = await getSupabaseClient().rpc('threads_delete_event', { p_id: id })
  return error ? error.message || 'Could not delete the event' : null
}
