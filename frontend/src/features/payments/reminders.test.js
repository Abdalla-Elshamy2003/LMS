import test from 'node:test'
import assert from 'node:assert/strict'
import { reminderResult } from './reminders.js'

test('the result says what really went out', () => {
  assert.equal(reminderResult({ sent: 0, skipped: 0, ruleActive: false }).tone, 'warning')
  assert.equal(reminderResult({ sent: 0, skipped: 4, ruleActive: true }).tone, 'info')
  assert.match(reminderResult({ sent: 0, skipped: 4, ruleActive: true }).text, /اتسابوا/)
  assert.equal(reminderResult({ sent: 2, skipped: 0, ruleActive: true }).tone, 'success')
})
