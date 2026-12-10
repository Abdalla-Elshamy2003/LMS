import assert from 'node:assert/strict'
import test from 'node:test'
import { CLOSURE_OPEN_QUESTIONS, COURSE_CLOSURE_CAPABILITIES, REFUND_ELIGIBILITY, closurePreview, refundEligibility } from './courseClosure.js'

test('closure and refund stay disabled until the backend workflow exists', () => {
  assert.equal(COURSE_CLOSURE_CAPABILITIES.canPreview, false)
  assert.equal(COURSE_CLOSURE_CAPABILITIES.canClose, false)
  assert.ok(CLOSURE_OPEN_QUESTIONS.length >= 4)
})

test('eligibility labels resolve known keys only', () => {
  assert.deepEqual(Object.keys(REFUND_ELIGIBILITY), ['ELIGIBLE', 'OUTSIDE_WINDOW'])
  assert.equal(refundEligibility('ELIGIBLE').label, 'هيترد له')
  assert.equal(refundEligibility('PAID'), null)
})

test('the preview is null until the server sends one and never fills in zeros', () => {
  assert.equal(closurePreview(null), null)
  assert.equal(closurePreview(undefined), null)
  const p = closurePreview({ eligibleCount: 12, totalCount: 48, refundTotal: 4200, balanceDeduction: 4200, windowStart: '2026-10-19', students: [] })
  assert.deepEqual(p, { windowStart: '2026-10-19', eligibleCount: 12, totalCount: 48, refundTotal: 4200, balanceDeduction: 4200, students: [] })
  const bad = closurePreview({ eligibleCount: '12', totalCount: -1, refundTotal: NaN })
  assert.deepEqual(bad, { windowStart: null, eligibleCount: null, totalCount: null, refundTotal: null, balanceDeduction: null, students: null })
})
