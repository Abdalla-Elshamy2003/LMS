import test from 'node:test'
import assert from 'node:assert/strict'
import { priceForm, priceProblem, priceValue } from './price.js'

test('an emptied price is a mistake, never a free course', () => {
  assert.match(priceProblem({ price: '', free: false }), /اكتب السعر/)
  assert.match(priceProblem({ price: '  ', free: false }), /اكتب السعر/)
  assert.equal(priceValue({ price: '', free: false }), null)
})

test('free is its own choice, and a typed zero points to it', () => {
  assert.equal(priceProblem({ price: '', free: true }), '')
  assert.equal(priceValue({ price: '150', free: true }), 0)
  assert.match(priceProblem({ price: '0', free: false }), /مجاني/)
})

test('a saved price comes back as it was', () => {
  for (const saved of [150, 99.5, 0]) assert.equal(priceValue(priceForm(saved)), saved)
  assert.deepEqual(priceForm(null), { price: '', free: false })
})

test('negative, huge and non-numeric prices are refused', () => {
  for (const price of ['-1', '1000001', 'abc']) assert.equal(priceProblem({ price, free: false }), 'السعر مش صحيح')
})
