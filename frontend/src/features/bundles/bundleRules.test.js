import test from 'node:test'
import assert from 'node:assert/strict'
import { blankBundle, blankMember, bundleBody, bundleChanged, bundleProblems, bundleTodo, canSell, toDraft } from './bundleRules.js'

const member = (over = {}) => ({ ...blankMember(), subject: 'فيزياء', ...over })
const valid = (over = {}) => ({ ...blankBundle(), name: 'التفوق', slug: 'excellence', members: [member()], ...over })

test('an empty price means not for sale, a zero is a slip', () => {
  assert.equal(bundleProblems(valid()).section, null)
  assert.equal(bundleBody(valid()).price, null)
  assert.match(bundleProblems(valid({ price: '0' })).fields.price, /أكبر من صفر/)
})

test('each problem sits on its own field and says which section to open', () => {
  assert.match(bundleProblems(valid({ name: ' ' })).fields.name, /اسم/)
  assert.equal(bundleProblems(valid({ slug: 'باقة' })).section, 'details')
  assert.equal(bundleProblems(valid({ members: [] })).section, 'teachers')
  const a = member({ academyId: 4 }), b = member({ academyId: 4, subject: '', introVideoUrl: 'http://x.com' })
  const found = bundleProblems(valid({ members: [a, b] }))
  assert.equal(found.members[a.key], undefined)
  assert.deepEqual(Object.keys(found.members[b.key]).sort(), ['academyId', 'introVideoUrl', 'subject'])
})

test('unsaved edits are noticed; typing the same number, or what the server only shows, is not one', () => {
  const saved = { ...valid({ id: 1, price: 100 }), subscribers: 3, unusedCodes: 2 }
  assert.equal(bundleChanged({ ...toDraft(saved), price: '100', subscribers: 9 }, saved), false)
  assert.equal(bundleChanged({ ...saved, tagline: 'جديد' }, saved), true)
  assert.equal('key' in bundleBody(toDraft(saved)).members[0], false)
  assert.equal('subscribers' in bundleBody(saved), false)
})

test('a package lists what it still needs, and nothing once it can be bought', () => {
  const bare = valid({ id: 1, published: false })
  assert.deepEqual(bundleTodo(bare).map((t) => t.key), ['teachers', 'price', 'published'])
  assert.equal(canSell(bare), false)
  const ready = valid({ id: 1, price: 500, instapayNumber: '1', unusedCodes: 4, members: [member({ open: true })] })
  assert.equal(canSell(ready), true)
  assert.deepEqual(bundleTodo(ready), [])
  assert.deepEqual(bundleTodo({ ...ready, unusedCodes: 0, instapayNumber: '' }).map((t) => t.key), ['pay', 'codes'])
})
