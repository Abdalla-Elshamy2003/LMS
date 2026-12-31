import assert from 'node:assert/strict'
import test from 'node:test'
import { blankPlan, planAdminError, planErrors, planRequest } from './planDraft.js'

const filled = (over = {}) => ({
  ...blankPlan(new Date('2026-11-01T10:00:00')), name: ' Growth ', code: 'GROWTH', publicKey: 'growth', price: '999', eligibleAccountTypes: ['TEACHER'],
  teacherSeats: { mode: 'LIMITED', value: '3' }, activeStudents: { mode: 'UNLIMITED', value: '7' }, storage: { mode: 'LIMITED', value: '1.5', unit: 'TB' }, additionalStudentPrice: '0', ...over,
})

test('a priced plan needs every limit; a quote plan needs none and has no price', () => {
  assert.deepEqual(planErrors(filled()), {})
  assert.deepEqual(Object.keys(planErrors(blankPlan())).sort(), ['activeStudents', 'additionalStudentPrice', 'code', 'eligibleAccountTypes', 'name', 'price', 'publicKey', 'storage', 'teacherSeats'])
  assert.deepEqual(Object.keys(planErrors(blankPlan())).length > 0 && planErrors({ ...blankPlan(), name: 'E', code: 'ENT', publicKey: 'ent', eligibleAccountTypes: ['CENTER'], pricingMode: 'QUOTE' }), {})
  for (const price of ['0', '-5', '9.999', 'abc']) assert.ok(planErrors(filled({ price })).price, price)
  assert.ok(planErrors(filled({ code: 'growth' })).code)
  assert.ok(planErrors(filled({ effectiveAt: '' })).effectiveAt)
})

test('the body converts storage to bytes once and states unlimited explicitly', () => {
  const body = planRequest(filled())
  assert.deepEqual([body.name, body.price, body.pricingMode], ['Growth', 999, 'FIXED'])
  assert.deepEqual(body.commercialTerms.storageBytes, { mode: 'LIMITED', value: 1.5e12 })
  assert.deepEqual(body.commercialTerms.activeStudents, { mode: 'UNLIMITED', value: null })
  assert.equal(body.commercialTerms.additionalStudentPrice, 0)
  assert.equal(body.commercialTerms.effectiveAt, new Date('2026-11-01T10:00').toISOString())
  const quote = planRequest(filled({ pricingMode: 'QUOTE' }))
  assert.deepEqual([quote.price, quote.commercialTerms.teacherSeats, quote.commercialTerms.additionalStudentPrice], [null, null, null])
})

test('server refusals are translated, by code first', () => {
  assert.match(planAdminError(409, 'Platform plan code already exists'), /مستخدم/)
  assert.match(planAdminError(403), /مدير المنصة/)
  assert.match(planAdminError(500, 'raw english'), /تعذّر/)
})
