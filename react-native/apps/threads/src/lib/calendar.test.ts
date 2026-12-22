import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  monthGrid,
  moveStart,
  normalizeEventDraft,
  occurrencesBetween,
  occursOn,
  planEventReminders,
  shiftMonth,
  timeLabel,
  type CalendarEvent,
  type EventDraft,
} from './calendar.ts'

function event(patch: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'e1',
    title: 'Standup',
    notes: '',
    startsOn: '2026-12-22',
    endsOn: '2026-12-22',
    startTime: '10:00',
    endTime: '10:30',
    repeat: 'never',
    repeatUntil: null,
    remindMinutes: null,
    ...patch,
  }
}

const draft: EventDraft = {
  title: ' Trip ',
  notes: '',
  allDay: false,
  startsOn: '2026-12-31',
  startTime: '23:00',
  endsOn: '2027-01-01',
  endTime: '00:30',
  repeat: 'never',
  repeatUntil: '2027-02-01',
  remindMinutes: 10,
}

const starts = (item: CalendarEvent, from: string, to: string) =>
  occurrencesBetween([item], from, to).map((found) => found.startsOn)

describe('month grid', () => {
  it('covers six weeks from the chosen first weekday', () => {
    const sunday = monthGrid('2026-12-22', 0)
    assert.equal(sunday.length, 42)
    assert.equal(sunday[0], '2026-11-29')
    assert.equal(monthGrid('2026-12-22', 1)[0], '2026-11-30')
  })

  it('moves across years', () => {
    assert.equal(shiftMonth('2026-12-31', 1), '2027-01-01')
    assert.equal(shiftMonth('2027-01-15', -1), '2026-12-01')
  })
})

describe('repeats', () => {
  it('expands daily and weekly, and honours the last day', () => {
    assert.deepEqual(starts(event({ repeat: 'daily', repeatUntil: '2026-12-24' }), '2026-12-20', '2026-12-31'), [
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
    ])
    assert.deepEqual(starts(event({ repeat: 'weekly' }), '2027-01-01', '2027-01-15'), [
      '2027-01-05',
      '2027-01-12',
    ])
  })

  it('skips months and years without the date', () => {
    assert.deepEqual(
      starts(event({ startsOn: '2027-01-31', endsOn: '2027-01-31', repeat: 'monthly' }), '2027-01-01', '2027-04-30'),
      ['2027-01-31', '2027-03-31'],
    )
    assert.deepEqual(
      starts(event({ startsOn: '2028-02-29', endsOn: '2028-02-29', repeat: 'yearly' }), '2029-01-01', '2032-12-31'),
      ['2032-02-29'],
    )
  })

  it('never shows before the first day', () => {
    assert.deepEqual(starts(event({ repeat: 'daily' }), '2026-12-01', '2026-12-21'), [])
  })
})

describe('days and labels', () => {
  const clock = (value: string) => value

  it('spans several days', () => {
    const trip = event({ endsOn: '2026-12-24', startTime: '18:00', endTime: '09:00' })
    const [found] = occurrencesBetween([trip], '2026-12-23', '2026-12-23')
    assert.equal(occursOn(found, '2026-12-24'), true)
    assert.equal(timeLabel(found, '2026-12-22', clock), 'From 18:00')
    assert.equal(timeLabel(found, '2026-12-23', clock), 'All day')
    assert.equal(timeLabel(found, '2026-12-24', clock), 'Until 09:00')
  })

  it('does not spill an event that ends at midnight into the next day', () => {
    const late = event({ endsOn: '2026-12-23', startTime: '22:00', endTime: '00:00' })
    assert.equal(occurrencesBetween([late], '2026-12-23', '2026-12-23').length, 0)
  })
})

describe('reminders', () => {
  const now = new Date(2026, 11, 22, 8, 0)

  it('fires before the start and skips past times', () => {
    const plan = planEventReminders([event({ repeat: 'daily', remindMinutes: 10 })], now, 2)
    assert.deepEqual(
      plan.map((item) => item.identifier),
      ['event:e1:2026-12-22', 'event:e1:2026-12-23'],
    )
    assert.equal(plan[0].date.getHours(), 9)
    assert.equal(plan[0].date.getMinutes(), 50)
    assert.equal(planEventReminders([event({ remindMinutes: 180 })], now).length, 0)
  })

  it('fires all-day events at 9 am, or the day before', () => {
    const allDay = event({ startsOn: '2026-12-25', endsOn: '2026-12-25', startTime: null, endTime: null, remindMinutes: 1440 })
    const [plan] = planEventReminders([allDay], now)
    assert.equal(plan.date.getDate(), 24)
    assert.equal(plan.date.getHours(), 9)
  })

  it('includes a yearly event months ahead', () => {
    const birthday = event({ startsOn: '2000-11-01', endsOn: '2000-11-01', repeat: 'yearly', remindMinutes: 0 })
    assert.equal(planEventReminders([birthday], now)[0].identifier, 'event:e1:2027-11-01')
  })
})

describe('the form', () => {
  it('trims, keeps the end after the start, and drops repeat-until without a repeat', () => {
    const ok = normalizeEventDraft(draft)
    assert.equal(ok.ok, true)
    if (ok.ok) {
      assert.equal(ok.event.title, 'Trip')
      assert.equal(ok.event.repeatUntil, null)
    }
    assert.equal(normalizeEventDraft({ ...draft, endsOn: '2026-12-31', endTime: '23:00' }).ok, false)
    assert.equal(normalizeEventDraft({ ...draft, allDay: true, endsOn: '2026-12-31' }).ok, true)
    assert.equal(normalizeEventDraft({ ...draft, title: ' ' }).ok, false)
  })

  it('keeps the length when the start moves', () => {
    const moved = moveStart(draft, '2027-01-02', '09:00')
    assert.equal(moved.endsOn, '2027-01-02')
    assert.equal(moved.endTime, '10:30')
  })
})
