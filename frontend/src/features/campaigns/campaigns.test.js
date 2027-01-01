import test from 'node:test'
import assert from 'node:assert/strict'
import { blankRule, ruleBody, ruleProblems, ruleToForm } from './rules.config.js'
import { deliveryReason, deliverySummary } from './deliveries.config.js'

test('a new rule only needs a name', () => {
  assert.deepEqual(Object.keys(ruleProblems(blankRule())), ['name'])
  assert.deepEqual(ruleProblems({ ...blankRule(), name: 'غياب' }), {})
})

test('a rule needs a channel, someone to tell and a threshold that is not negative', () => {
  const form = { ...blankRule(), name: 'غياب', channels: [], notifyParent: false, threshold: '-1' }
  assert.deepEqual(Object.keys(ruleProblems(form)).sort(), ['audience', 'channels', 'threshold'])
})

test('a rule keeps its channels through editing', () => {
  const form = ruleToForm({ name: 'غياب', triggerType: 'STUDENT_ABSENT', channels: 'IN_APP, EMAIL', notifyParent: true, notifyTeacher: false, active: true })
  assert.deepEqual(form.channels, ['IN_APP', 'EMAIL'])
  assert.equal(ruleBody(form).channels, 'IN_APP,EMAIL')
  assert.equal(ruleBody(form).threshold, null)
})

test('outcomes read as words, and nothing outside the platform reads as nothing', () => {
  assert.equal(deliverySummary({ SENT: 2, FAILED: 1, SKIPPED: 0 }), 'اتبعتت ٢ · فشلت ١')
  assert.equal(deliverySummary({}), '')
  assert.equal(deliveryReason('NO_ADDRESS'), 'مفيش رقم أو إيميل مسجّل للمستلم')
})
