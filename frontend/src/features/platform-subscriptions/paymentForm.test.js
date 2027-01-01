import assert from 'node:assert/strict'
import test from 'node:test'
import { cairoToday, claimBody, claimProblems, confirmBody, confirmProblems, emptyConfirm, transferProblems } from './paymentForm.js'

const NOW = Date.parse('2026-11-19T10:00:00Z')
const good = { ...emptyConfirm({ amount: 499 }), reference: 'TX-1234', receivedOn: '2026-11-18', verified: true }

test('the day is the day in Cairo', () => {
  assert.equal(cairoToday(Date.parse('2026-11-19T22:30:00Z')), '2026-11-20')
  assert.equal(cairoToday(NOW), '2026-11-19')
})

test('money is confirmed only with enough of it, a reference, a real day and the admin saying they checked', () => {
  assert.deepEqual(confirmProblems(good, 499, NOW), {})
  assert.deepEqual(Object.keys(confirmProblems({ ...good, receivedAmount: '498.99', reference: 'abc', receivedOn: '2026-11-20', verified: false }, 499, NOW)), ['receivedAmount', 'reference', 'receivedOn', 'verified'])
  for (const amount of ['', '0', '-5', '1e3', '10.123']) assert.ok(confirmProblems({ ...good, receivedAmount: amount }, null, NOW).receivedAmount, amount)
  for (const day of ['', '2025-11-01']) assert.ok(confirmProblems({ ...good, receivedOn: day }, 499, NOW).receivedOn, day)
  assert.deepEqual(confirmBody({ ...good, reference: ' TX-1234 ' }), { receivedAmount: 499, reference: 'TX-1234', receivedOn: '2026-11-18', method: 'INSTAPAY', verifiedByAdmin: true, notes: null })
})

test('an owner claims at least what the invoice asks for', () => {
  const claim = { amount: '999', reference: ' 123456 ', method: 'BANK_TRANSFER' }
  assert.deepEqual(claimProblems(claim, 999), {})
  assert.ok(claimProblems(claim, 1000).amount)
  assert.deepEqual(claimBody(claim), { amount: 999, reference: '123456', method: 'BANK_TRANSFER' })
})

test('a transfer to an owner needs its reference and a day that has come', () => {
  assert.deepEqual(Object.keys(transferProblems({ reference: 'T-9', transferredOn: '2026-11-19' }, NOW)), ['reference'])
  assert.deepEqual(transferProblems({ reference: 'TX-9', transferredOn: '2026-11-19' }, NOW), {})
  assert.ok(transferProblems({ reference: 'TX-99', transferredOn: '2026-11-21' }, NOW).transferredOn)
})
