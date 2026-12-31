import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FIRST_PAGE, PAYMENT_REVIEW_CAPABILITIES, REJECT_REASONS, REVIEW_CAPABILITIES, UNAVAILABLE, adminReadError, applicationStatus,
  financialStatus, invoiceStatus, listParams, nextPage, previousPage, rejectFormComplete, rejectReasonByCode, withFilter,
} from './applications.js'

test('server states are labelled, and unknown codes are shown as they came', () => {
  assert.equal(applicationStatus('SUBMITTED').label, 'تم التقديم')
  assert.equal(applicationStatus('SOMETHING_ELSE').label, 'SOMETHING_ELSE')
  assert.equal(invoiceStatus(null).label, UNAVAILABLE)
  assert.equal(financialStatus('NOT_TRACKED').tone, 'neutral')
})

test('the list sends only what is set, and a search only from two characters', () => {
  assert.deepEqual(listParams(FIRST_PAGE), {})
  assert.deepEqual(listParams({ ...FIRST_PAGE, q: ' س ' }), {})
  assert.deepEqual(listParams({ q: '  سارة ', accountType: 'CENTER', cursors: [null, 'c1'] }), { q: 'سارة', accountType: 'CENTER', cursor: 'c1' })
  assert.equal(listParams({ ...FIRST_PAGE, q: 'x'.repeat(150) }).q.length, 100)
})

test('pages walk forwards and back, and a filter change drops the cursors', () => {
  const third = nextPage(nextPage(FIRST_PAGE, 'c1'), 'c2')
  assert.deepEqual(third.cursors, [null, 'c1', 'c2'])
  assert.equal(nextPage(third, null), third)
  assert.deepEqual(previousPage(third).cursors, [null, 'c1'])
  assert.equal(previousPage(FIRST_PAGE), FIRST_PAGE)
  assert.deepEqual(withFilter(third, { accountType: 'TEACHER' }), { q: '', accountType: 'TEACHER', cursors: [null] })
})

test('a refusal, a missing application and an outage are worded apart', () => {
  assert.equal(new Set([403, 404, 503, 500].map(adminReadError)).size, 4)
})

test('review and payment actions stay off until the backend has them', () => {
  assert.deepEqual([REVIEW_CAPABILITIES.canApprove, REVIEW_CAPABILITIES.canReject], [false, false])
  assert.deepEqual([PAYMENT_REVIEW_CAPABILITIES.canConfirm, PAYMENT_REVIEW_CAPABILITIES.canRejectReceipt], [false, false])
})

test('rejection reasons use the backend reason codes, and OTHER needs a customer message', () => {
  assert.deepEqual(REJECT_REASONS.map((r) => r.code), ['AMOUNT_MISMATCH', 'TRANSFER_NOT_RECEIVED', 'RECEIPT_UNCLEAR', 'INCOMPLETE_DATA', 'OTHER'])
  assert.equal(rejectReasonByCode('RECEIPT_UNCLEAR').label, 'إيصال غير واضح')
  assert.equal(rejectReasonByCode('إيصال غير واضح'), null)
  assert.equal(rejectFormComplete('AMOUNT_MISMATCH', ''), true)
  assert.equal(rejectFormComplete('OTHER', '   '), false)
  assert.equal(rejectFormComplete('OTHER', 'سبب آخر'), true)
  assert.equal(rejectFormComplete('UNKNOWN', 'x'), false)
})
