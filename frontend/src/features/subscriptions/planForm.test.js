import test from 'node:test'
import assert from 'node:assert/strict'
import { planLengths, planProblems } from './planForm.js'

const form = { price: '300', months: 2 }

test('an extra length without a price stops the save and points at its row', () => {
  const errors = planProblems(form, [{ months: 6, price: '500' }, { months: 12, price: '' }])
  assert.deepEqual(Object.keys(errors.extras), ['1'])
  assert.deepEqual(planProblems(form, [{ months: 6, price: '500' }]), {})
})

test('no price means not for sale yet, but not with extra lengths', () => {
  assert.deepEqual(planProblems({ price: '', months: 2 }, []), {})
  assert.ok(planProblems({ price: '', months: 2 }, [{ months: 6, price: '500' }]).price)
  assert.ok(planProblems({ price: '0', months: 2 }, []).price)
  assert.ok(planProblems({ price: '300', months: 25 }, []).months)
})

test('the lengths a plan sells come shortest first', () => {
  const plan = { months: 3, price: 300, finalPrice: 270, extraOptions: [{ months: 12, price: 900 }, { months: 1, price: 110 }] }
  assert.deepEqual(planLengths(plan).map((l) => [l.months, l.price]), [[1, 110], [3, 270], [12, 900]])
})
