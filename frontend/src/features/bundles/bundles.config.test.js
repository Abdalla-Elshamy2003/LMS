import test from 'node:test'
import assert from 'node:assert/strict'
import { blankBundle, bundleBody, bundleChanged, bundleProblem } from './bundles.config.js'

test('an empty price means not for sale, a zero is a slip', () => {
  const b = { ...blankBundle(), name: 'التفوق' }
  assert.equal(bundleProblem(b), '')
  assert.equal(bundleBody(b).price, null)
  assert.match(bundleProblem({ ...b, price: '0' }), /أكبر من صفر/)
  assert.match(bundleProblem({ ...b, name: ' ' }), /اسم/)
})

test('unsaved edits are noticed; typing the same number is not one', () => {
  const saved = { ...blankBundle(), id: 1, name: 'أ', price: 100 }
  assert.equal(bundleChanged({ ...saved, price: '100' }, saved), false)
  assert.equal(bundleChanged({ ...saved, tagline: 'جديد' }, saved), true)
})
