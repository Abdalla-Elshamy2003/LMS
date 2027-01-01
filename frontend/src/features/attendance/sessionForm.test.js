import test from 'node:test'
import assert from 'node:assert/strict'
import { rosterChanges, sessionBody, sessionErrors, sessionForm, shiftTime } from './sessionForm.js'

test('a new session starts today around now and never runs past midnight', () => {
  const form = sessionForm(null, new Date('2027-01-15T14:08:00Z'))
  assert.deepEqual([form.date, form.startTime, form.endTime], ['2027-01-15', '16:00', '17:30'])
  const late = sessionForm(null, new Date('2027-01-15T21:50:00Z'))
  assert.ok(late.endTime > late.startTime)
  assert.equal(shiftTime('23:30', 90), '23:59')
})

test('editing shows the Cairo hours of the session', () => {
  const form = sessionForm({ courseId: 4, title: 'حصة', scheduledStart: '2027-07-15T13:00:00Z', scheduledEnd: '2027-07-15T14:30:00Z' })
  assert.deepEqual([form.date, form.startTime, form.endTime, form.groupId], ['2027-07-15', '16:00', '17:30', ''])
})

test('the form catches what the server would refuse', () => {
  const form = { ...sessionForm(null), startTime: '10:00', endTime: '09:00' }
  assert.deepEqual(Object.keys(sessionErrors(form)).sort(), ['courseId', 'endTime'])
  assert.deepEqual(sessionErrors({ ...form, courseId: '3', endTime: '11:00' }), {})
  assert.equal(sessionBody({ ...form, courseId: '3', title: '  ' }).title, null)
})

test('only changed roster rows are sent', () => {
  const saved = [{ studentId: 1, status: 'PRESENT', lateMinutes: 0 }, { studentId: 2, status: 'UNMARKED' }, { studentId: 3, status: 'LATE', lateMinutes: 12 }]
  assert.deepEqual(rosterChanges(saved, saved.map((r) => ({ ...r }))), [])
  const rows = [saved[0], { ...saved[1], status: 'ABSENT' }, { ...saved[2], status: 'PRESENT' }]
  assert.deepEqual(rosterChanges(saved, rows), [
    { studentId: 2, status: 'ABSENT', lateMinutes: 0, reason: null }, { studentId: 3, status: 'PRESENT', lateMinutes: 0, reason: null },
  ])
})
