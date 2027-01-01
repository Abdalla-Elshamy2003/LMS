import test from 'node:test'
import assert from 'node:assert/strict'
import { contentBody, isDirty, paymentsBody, rebase } from './academyForm.js'

const saved = { id: 1, name: 'أ. أحمد', headline: 'قديم', gallery: ['a'], instapayNumber: '010', vodafoneCashNumber: null, paymentNote: '' }

test('a new poster reaches the form without losing the text being typed', () => {
  const form = { ...saved, headline: 'لسه بكتبه' }
  const after = rebase(form, saved, { ...saved, gallery: ['a', 'b'] })
  assert.equal(after.headline, 'لسه بكتبه')
  assert.deepEqual(after.gallery, ['a', 'b'])
})

test('each tab saves its own fields only', () => {
  const form = { ...saved, headline: 'لسه بكتبه', instapayNumber: '011' }
  assert.equal(paymentsBody(form, saved).headline, 'قديم')
  assert.equal(paymentsBody(form, saved).instapayNumber, '011')
  assert.equal(contentBody(form, saved).headline, 'لسه بكتبه')
  assert.equal(contentBody(form, saved).instapayNumber, '010')
})

test('unsaved text is noticed; an empty box over a null is not one', () => {
  assert.equal(isDirty({ ...saved, vodafoneCashNumber: '' }, saved), false)
  assert.equal(isDirty({ ...saved, headline: 'جديد' }, saved), true)
  assert.equal(isDirty(null, saved), false)
})
