import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ADMIN_SUBSCRIPTION_CAPABILITIES, filterOptions, filterSubscriptions, needsAttention, ownerType, planDistribution,
  summaryValue,
} from './adminSubscriptions.js'
import { PLANS } from './plans.fixtures.js'

// Synthetic fixtures for these tests only.
const rows = [
  { id: 1, ownerName: 'Test Academy A', ownerType: 'CENTER_ADMIN', planKey: 'academy', status: 'EXPIRING_SOON', paymentState: 'VERIFIED' },
  { id: 2, ownerName: 'Test Teacher B', ownerType: 'TEACHER', planKey: 'starter', status: 'ACTIVE', paymentState: 'PENDING_REVIEW' },
  { id: 3, ownerName: 'Test Center C', ownerType: 'CENTER_ADMIN', planKey: 'growth', status: 'ACTIVE', paymentState: 'VERIFIED' },
  { id: 4, ownerName: 'Test Teacher D', ownerType: 'TEACHER', planKey: 'growth', status: 'EXPIRED', paymentState: 'NOT_SUBMITTED' },
]

test('admin actions stay disabled until the backend exists', () => {
  assert.equal(ADMIN_SUBSCRIPTION_CAPABILITIES.canRecordRenewal, false)
  assert.equal(ADMIN_SUBSCRIPTION_CAPABILITIES.canChangePlan, false)
  assert.equal(ADMIN_SUBSCRIPTION_CAPABILITIES.canPause, false)
})

test('an unavailable list stays unavailable: null, never an empty result', () => {
  assert.equal(filterSubscriptions(null, {}), null)
  assert.equal(filterSubscriptions(undefined, { q: 'x' }), null)
  assert.equal(needsAttention(null), null)
  assert.deepEqual(filterSubscriptions([], {}), [])
})

test('search and filters work over the returned rows', () => {
  const ids = (f) => filterSubscriptions(rows, f).map((r) => r.id)
  assert.deepEqual(ids({}), [1, 2, 3, 4])
  assert.deepEqual(ids({ q: 'teacher' }), [2, 4])
  assert.deepEqual(ids({ q: '  ACADEMY a ' }), [1])
  assert.deepEqual(ids({ status: 'ACTIVE' }), [2, 3])
  assert.deepEqual(ids({ plan: 'growth' }), [3, 4])
  assert.deepEqual(ids({ ownerType: 'TEACHER' }), [2, 4])
  assert.deepEqual(ids({ payment: 'VERIFIED', ownerType: 'CENTER_ADMIN' }), [1, 3])
  assert.deepEqual(ids({ plan: 'enterprise' }), [])
})

test('needs attention: expiring, expired, grace or suspended, or a payment under review or rejected', () => {
  assert.deepEqual(needsAttention(rows).map((r) => r.id), [1, 2, 4])
})

test('plan distribution comes from the server summary and is null unless complete', () => {
  assert.equal(planDistribution(null, PLANS), null)
  assert.equal(planDistribution({ starter: 1, growth: 2, academy: 3 }, PLANS), null, 'missing enterprise')
  assert.equal(planDistribution({ starter: 1 }, []), null, 'no catalogue')
  assert.equal(planDistribution({ starter: 1, growth: 2, academy: 3, enterprise: -1 }, PLANS), null)
  const d = planDistribution({ starter: 17, growth: 13, academy: 7, enterprise: 1 }, PLANS)
  assert.deepEqual(d.map((r) => [r.plan.key, r.count, r.percent]), [['starter', 17, 45], ['growth', 13, 34], ['academy', 7, 18], ['enterprise', 1, 3]])
  assert.deepEqual(planDistribution({ starter: 0, growth: 0, academy: 0, enterprise: 0 }, PLANS).map((r) => r.percent), [0, 0, 0, 0])
})

test('summary values are the server numbers or null, and options come from the catalogue', () => {
  assert.equal(summaryValue(null, 'active'), null)
  assert.equal(summaryValue({ active: 0 }, 'active'), 0)
  assert.equal(summaryValue({ active: '38' }, 'active'), null)
  assert.deepEqual(filterOptions(PLANS).plan.map((o) => o.value), ['starter', 'growth', 'academy', 'enterprise'])
  assert.equal(filterOptions(PLANS).status.some((o) => o.value === 'NONE'), false)
  assert.equal(ownerType('TEACHER').label, 'مدرس')
  assert.equal(ownerType('STUDENT'), null)
})
