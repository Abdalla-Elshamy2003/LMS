import assert from 'node:assert/strict'
import test from 'node:test'
import { LEGACY_ROW, PLANS, planByKey } from './plans.fixtures.js'
import { toPlan } from './plans.js'
import {
  INVOICE_STATES, ROLE_COPY, SUBSCRIPTION_CAPABILITIES, SUBSCRIPTION_STATUS, canViewSubscription, ownsSubscription, extraStudents,
  billingPeriod, extraStudentsCharge, fmtBytes, invoiceState, latestRenewalState, meterLevel, nextInvoiceEstimate,
  planChangeOptions, roleCopy, subscriptionLoadError, subscriptionStatus, teacherLimitState, toSubscription, usagePercent,
} from './subscription.js'

const ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'ACCOUNTANT', 'SUPPORT', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER', 'STUDENT', 'PARENT', 'CENTER_ADMIN']

test('only TEACHER and CENTER_ADMIN can view the platform subscription', () => {
  assert.deepEqual(ROLES.filter(canViewSubscription), ['TEACHER', 'CENTER_ADMIN'])
  assert.equal(canViewSubscription(undefined), false)
})

test('renewal and plan change stay disabled until backend integration', () => {
  assert.equal(SUBSCRIPTION_CAPABILITIES.canRenew, false)
  assert.equal(SUBSCRIPTION_CAPABILITIES.canRequestPlanChange, false)
})

test('status and invoice enums resolve known keys and return null otherwise', () => {
  assert.deepEqual(Object.keys(SUBSCRIPTION_STATUS), ['NONE', 'PENDING_ACTIVATION', 'ACTIVE', 'EXPIRING_SOON', 'GRACE', 'EXPIRED', 'SUSPENDED', 'LEGACY'])
  assert.deepEqual(Object.keys(INVOICE_STATES), ['NOT_SUBMITTED', 'PENDING_REVIEW', 'VERIFIED', 'REJECTED'])
  assert.equal(subscriptionStatus('ACTIVE').label, 'نشط')
  assert.equal(subscriptionStatus('PAID'), null)
  assert.equal(invoiceState(undefined), null)
})

test('usage maths returns null for unknown figures instead of guessing', () => {
  assert.equal(usagePercent(null, 100), null)
  assert.equal(usagePercent(10, null), null)
  assert.equal(usagePercent(10, 0), null)
  assert.equal(usagePercent(-1, 100), null)
  assert.equal(usagePercent(45, 100), 45)
  assert.equal(meterLevel(undefined, 100), null)
  assert.equal(meterLevel(89, 100), 'ok')
  assert.equal(meterLevel(90, 100), 'warning')
  assert.equal(meterLevel(100, 100), 'full')
  assert.equal(meterLevel(101, 100), 'over')
})

test('extra students and the next-invoice estimate need both a priced plan and a real count', () => {
  const growth = planByKey('growth')
  assert.equal(extraStudents(null, 400), null)
  assert.equal(extraStudents(planByKey('enterprise'), 400), null)
  assert.equal(extraStudents(growth, null), null)
  assert.equal(extraStudents(toPlan(LEGACY_ROW), 400), null, 'an unstated limit is not zero')
  assert.equal(nextInvoiceEstimate(toPlan(LEGACY_ROW), 400), null)
  assert.equal(extraStudents(growth, 250), 0)
  assert.equal(extraStudents(growth, 340), 40)
  assert.equal(extraStudentsCharge(growth, 340), 280)
  assert.equal(nextInvoiceEstimate(growth, null), null)
  assert.deepEqual(nextInvoiceEstimate(growth, 340), { base: 999, extra: 40, charge: 280, total: 1279 })
})

test('bytes are formatted in decimal units, null when unknown', () => {
  assert.equal(fmtBytes(null), null)
  assert.equal(fmtBytes(0), '0 B')
  assert.equal(fmtBytes(1_500_000_000), '1.5 GB')
  assert.equal(fmtBytes(1e12), '1 TB')
})

test('the subscription is read as sent, with its plan found by code', () => {
  assert.equal(toSubscription(null, PLANS), null)
  assert.equal(toSubscription({ tenantId: 1, legacyPlan: 'PRO', subscription: null }, PLANS), null, 'a legacy label is not a subscription')
  const row = { id: 5, planCode: 'GROWTH', status: 'ACTIVE', startsAt: '2026-12-01T00:00:00Z', expiresAt: '2027-01-01T00:00:00Z', graceEndsAt: null }
  const known = toSubscription({ subscription: row }, PLANS)
  assert.deepEqual([known.plan.key, known.planKey, known.status, known.expiresAt, known.graceEndsAt], ['growth', 'growth', 'ACTIVE', '2027-01-01T00:00:00Z', null])
  assert.equal(known.nextRenewalDate, undefined, 'the end of the period is not a renewal date')
  for (const plans of [null, []]) assert.deepEqual([toSubscription({ subscription: row }, plans).plan, toSubscription({ subscription: row }, plans).planCode], [null, 'GROWTH'])
  assert.equal(new Set([403, 409, 500].map(subscriptionLoadError)).size, 3)
})

test('plan-change options are the published plans that accept this kind of owner, none for other roles', () => {
  assert.deepEqual(planChangeOptions('TEACHER', PLANS).map((o) => o.plan.key), ['starter', 'growth', 'academy'])
  assert.deepEqual(planChangeOptions('CENTER_ADMIN', PLANS).map((o) => o.plan.key), ['growth', 'academy', 'enterprise'])
  assert.deepEqual(planChangeOptions('STUDENT', PLANS), [])
  assert.equal(planChangeOptions('TEACHER', PLANS).some((o) => o.current), false, 'no current plan is assumed')
  assert.deepEqual(planChangeOptions('TEACHER', PLANS, 'growth').filter((o) => o.current).map((o) => o.plan.key), ['growth'])
})

test('role wording exists for both subscriber roles only', () => {
  assert.deepEqual(Object.keys(ROLE_COPY), ['TEACHER', 'CENTER_ADMIN'])
  assert.equal(roleCopy('ASSISTANT'), null)
})

test('teacher limit: unknown figures show nothing; near, full and over are flagged', () => {
  assert.equal(teacherLimitState(null), null)
  assert.equal(teacherLimitState({ used: 3 }), null)
  assert.equal(teacherLimitState({ used: null, limit: 5 }), null)
  assert.deepEqual(teacherLimitState({ used: 2, limit: 5 }), { used: 2, limit: 5, remaining: 3, level: 'ok' })
  assert.equal(teacherLimitState({ used: 4, limit: 5 }).level, 'near', 'one seat left')
  assert.equal(teacherLimitState({ used: 9, limit: 10 }).level, 'near', '90%')
  assert.equal(teacherLimitState({ used: 0, limit: 1 }).level, 'ok', 'a single-seat plan is not near at zero')
  assert.deepEqual(teacherLimitState({ used: 5, limit: 5 }), { used: 5, limit: 5, remaining: 0, level: 'full' })
  assert.deepEqual(teacherLimitState({ used: 6, limit: 5 }), { used: 6, limit: 5, remaining: 0, level: 'over' })
})

test('billing period reads the server fields only, null when missing', () => {
  assert.deepEqual(billingPeriod(null), { start: null, end: null, nextRenewal: null })
  assert.deepEqual(
    billingPeriod({ currentPeriodStart: '2026-11-01', currentPeriodEnd: '2026-12-01', nextRenewalDate: '2026-12-01' }),
    { start: '2026-11-01', end: '2026-12-01', nextRenewal: '2026-12-01' },
  )
})

test('latest renewal: unavailable, none yet, or the newest invoice with its state', () => {
  assert.equal(latestRenewalState(null), null)
  assert.deepEqual(latestRenewalState([]), { invoice: null, state: null })
  const latest = latestRenewalState([{ id: 2, paymentState: 'PENDING_REVIEW' }, { id: 1, paymentState: 'VERIFIED' }])
  assert.equal(latest.invoice.id, 2)
  assert.equal(latest.state, INVOICE_STATES.PENDING_REVIEW)
  assert.equal(latestRenewalState([{ id: 3, paymentState: 'WHATEVER' }]).state, null)
})

test('only the owner of an academy or center rents the platform', () => {
  const teacher = { id: 7, role: 'TEACHER' }
  assert.equal(ownsSubscription({ id: 1, role: 'CENTER_ADMIN' }, null), true)
  assert.equal(ownsSubscription(teacher, null), null)
  assert.equal(ownsSubscription(teacher, {}), false)
  assert.equal(ownsSubscription(teacher, { teacherId: 8 }), false)
  assert.equal(ownsSubscription(teacher, { teacherId: 7 }), true)
  assert.equal(ownsSubscription(teacher, { unknown: true }), true)
  assert.equal(ownsSubscription({ id: 7, role: 'STUDENT' }, { teacherId: 7 }), false)
})
