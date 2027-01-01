import test from 'node:test'
import assert from 'node:assert/strict'
import { addMonths, invoiceBody, invoiceProblems, owed, paymentProblem, split } from './invoiceDraft.js'

const form = { student: { id: 7 }, courseId: '', title: 'مصاريف', total: '1000', discount: '', plan: 'once', dueDate: '', installments: [] }

test('a split always adds up to the whole amount', () => {
  for (const [amount, count] of [[1000, 3], [99.99, 4], [0.05, 3]]) {
    const rows = split(amount, count, '2027-01-31')
    assert.equal(rows.length, count)
    assert.equal(Math.round(rows.reduce((a, r) => a + Number(r.amount) * 100, 0)), Math.round(amount * 100))
  }
})

test('months without the day use their last one', () => {
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28')
  assert.equal(addMonths('2027-11-30', 3), '2028-02-29')
})

test('the invoice says what is missing', () => {
  assert.deepEqual(invoiceProblems(form), {})
  assert.ok(invoiceProblems({ ...form, student: null }).student)
  assert.ok(invoiceProblems({ ...form, total: '' }).total)
  assert.ok(invoiceProblems({ ...form, discount: '1000' }).discount)
  const installments = split(900, 3, '2027-02-01')
  assert.ok(invoiceProblems({ ...form, plan: 'installments', installments }).installments)
  assert.deepEqual(invoiceProblems({ ...form, discount: '100', plan: 'installments', installments }), {})
  assert.equal(owed({ total: '1000', discount: '100' }), 900)
  assert.equal(invoiceBody({ ...form, plan: 'installments', installments }).installments.length, 3)
})

test('a payment fits what is left and covers its installment', () => {
  assert.equal(paymentProblem('100', 300, { amount: 100 }), '')
  assert.match(paymentProblem('301', 300), /المتبقي/)
  assert.match(paymentProblem('50', 300, { amount: 100 }), /القسط/)
  assert.equal(paymentProblem('40', 40, { amount: 100 }), '')
  assert.ok(paymentProblem('', 300))
})
