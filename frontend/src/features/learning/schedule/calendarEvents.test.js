import test from 'node:test'
import assert from 'node:assert/strict'
import { eventBody, eventErrors, eventForm } from './calendarEvents.js'

test('an event round-trips through the form in Cairo time', () => {
  const event = { title: 'اجتماع', type: 'MEETING', startAt: '2027-07-15T15:00:00Z', endAt: '2027-07-15T17:00:00Z' }
  const form = eventForm(event)
  assert.deepEqual([form.date, form.startTime, form.endTime], ['2027-07-15', '18:00', '20:00'])
  assert.equal(eventBody(form, event).startAt, '2027-07-15T15:00:00.000Z')
})

test('a holiday over several days keeps its last day', () => {
  const event = { title: 'إجازة', type: 'HOLIDAY', startAt: '2027-01-24T08:00:00Z', endAt: '2027-02-05T07:00:00Z' }
  const form = eventForm(event)
  assert.deepEqual(eventErrors(form, event), {})
  assert.equal(eventBody(form, event).endAt, '2027-02-05T07:00:00.000Z')
})

test('the end comes after the start', () => {
  const form = { ...eventForm(null, new Date('2027-01-01T10:00:00Z')), title: 'حفلة', endTime: '09:00' }
  assert.ok(eventErrors(form).endTime)
  assert.deepEqual(eventErrors({ ...form, endTime: '' }), {})
})
