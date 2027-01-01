import test from 'node:test'
import assert from 'node:assert/strict'
import { addDays, cairoDate, cairoInstant, cairoMonth, cairoTime, weekday } from './cairo.js'

test('the day changes at midnight in Cairo, not in London', () => {
  assert.equal(cairoDate('2027-01-31T22:30:00Z'), '2027-02-01')
  assert.equal(cairoMonth('2027-01-31T22:30:00Z'), '2027-02')
  assert.equal(cairoDate('2027-01-31T21:59:00Z'), '2027-01-31')
  assert.equal(cairoTime('2027-01-31T22:30:00Z'), '00:30')
})

test('a Cairo date and time becomes the right moment in winter and in summer', () => {
  assert.equal(cairoInstant('2027-01-15', '16:00'), '2027-01-15T14:00:00.000Z')
  assert.equal(cairoInstant('2027-07-15', '16:00'), '2027-07-15T13:00:00.000Z')
  assert.equal(cairoDate(cairoInstant('2027-07-15', '00:10')), '2027-07-15')
})

test('days move across months, and Sunday is 0', () => {
  assert.equal(addDays('2027-02-28', 1), '2027-03-01')
  assert.equal(addDays('2027-01-01', -1), '2026-12-31')
  assert.equal(weekday('2027-01-03'), 0)
  assert.equal(weekday('2027-01-02'), 6)
})
