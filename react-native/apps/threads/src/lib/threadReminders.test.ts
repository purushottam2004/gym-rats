import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  formatThreadDeadlineLabel,
  normalizeThreadDeadlineInput,
  planThreadReminderFires,
} from './threadReminders.ts'

describe('planThreadReminderFires', () => {
  it('schedules first fire at due time when still in the future', () => {
    const fires = planThreadReminderFires({
      threadId: 't1',
      settings: { remind_enabled: true, remind_every_minutes: null },
      dueOn: '2026-12-12',
      dueTime: '18:00',
      completed: false,
      today: '2026-12-12',
      now: new Date(2026, 11, 12, 10, 0, 0),
    })
    assert.equal(fires.length, 1)
    assert.equal(fires[0]?.identifier, 'thread:t1:2026-12-12:0')
    assert.equal(fires[0]?.date.getHours(), 18)
  })

  it('skips done threads', () => {
    const fires = planThreadReminderFires({
      threadId: 't1',
      settings: { remind_enabled: true, remind_every_minutes: 30 },
      dueOn: '2026-12-12',
      dueTime: '18:00',
      completed: true,
      today: '2026-12-12',
      now: new Date(2026, 11, 12, 10, 0, 0),
    })
    assert.equal(fires.length, 0)
  })

  it('rolls overdue deadlines onto today', () => {
    const fires = planThreadReminderFires({
      threadId: 't1',
      settings: { remind_enabled: true, remind_every_minutes: null },
      dueOn: '2026-12-10',
      dueTime: '09:00',
      completed: false,
      today: '2026-12-12',
      now: new Date(2026, 11, 12, 8, 0, 0),
    })
    assert.equal(fires.length, 1)
    assert.equal(fires[0]?.day, '2026-12-12')
    assert.equal(fires[0]?.date.getHours(), 9)
  })

  it('schedules a short every-N window for today after due time has passed', () => {
    const fires = planThreadReminderFires({
      threadId: 't1',
      settings: { remind_enabled: true, remind_every_minutes: 30 },
      dueOn: '2026-12-12',
      dueTime: '09:00',
      completed: false,
      today: '2026-12-12',
      now: new Date(2026, 11, 12, 10, 5, 0),
    })
    assert.equal(fires.length, 2)
    assert.equal(fires[0]?.date.getHours(), 10)
    assert.equal(fires[0]?.date.getMinutes(), 35)
  })
})

describe('formatThreadDeadlineLabel', () => {
  it('says No deadline when unset', () => {
    assert.equal(formatThreadDeadlineLabel(null, null), 'No deadline')
    assert.equal(formatThreadDeadlineLabel(undefined, '20:00'), 'No deadline')
  })

  it('shows compact date and due time when set', () => {
    const label = formatThreadDeadlineLabel('2026-12-28', '20:00', 'en-US')
    assert.match(label, /Dec/)
    assert.match(label, /28/)
    assert.match(label, /8:00/)
  })
})

describe('normalizeThreadDeadlineInput', () => {
  it('clears everything when empty and reminders off', () => {
    const result = normalizeThreadDeadlineInput({
      dueOn: '',
      dueTime: '',
      remindEnabled: false,
      everyMinutesText: '',
    })
    assert.deepEqual(result, {
      ok: true,
      due_on: null,
      due_time: null,
      remind_enabled: false,
      remind_every_minutes: null,
    })
  })

  it('requires a valid day and time for a deadline', () => {
    const badDay = normalizeThreadDeadlineInput({
      dueOn: 'soon',
      dueTime: '09:00',
      remindEnabled: false,
      everyMinutesText: '',
    })
    assert.equal(badDay.ok, false)

    const ok = normalizeThreadDeadlineInput({
      dueOn: '2026-12-12',
      dueTime: '09:15',
      remindEnabled: true,
      everyMinutesText: '15',
    })
    assert.deepEqual(ok, {
      ok: true,
      due_on: '2026-12-12',
      due_time: '09:15',
      remind_enabled: true,
      remind_every_minutes: 15,
    })
  })
})
