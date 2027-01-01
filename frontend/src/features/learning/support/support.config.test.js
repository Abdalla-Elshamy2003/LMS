import test from 'node:test'
import assert from 'node:assert/strict'
import { CASE_FILTERS, STATUS, caseTotals, statusOf } from './support.config.js'

test('totals count closed and resolved cases as done and the rest as open', () => {
  assert.deepEqual(caseTotals({ OPEN: 3, WAITING_REPLY: 2, RESOLVED: 4, CLOSED: 1 }), { all: 10, done: 5, open: 5 })
  assert.deepEqual(caseTotals(), { all: 0, done: 0, open: 0 })
})

test('every status has a filter', () => {
  assert.deepEqual(CASE_FILTERS.map((f) => f.value).sort(), ['ALL', ...Object.keys(STATUS)].sort())
})

test('a case waiting on the student does not read as waiting on staff', () => {
  assert.equal(statusOf('WAITING_REPLY').label, 'بانتظار ردك')
  assert.equal(statusOf('WAITING_REPLY', true).label, 'بانتظار رد الطالب')
})
