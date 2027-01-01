import assert from 'node:assert/strict'
import test from 'node:test'
import {
  COURSE_LOCK_NOTE, GRACE_PERIOD_DAYS, PLAN_CHANGE_STATES, RESTRICTED_STATUSES, STUDENT_COUNT_RULES, courseActionsLocked, graceState,
  lockCourseActions, pendingPlanChange, planChangeState, renewalDayNote, subscriptionStatus, upcomingInvoice,
} from './subscription.js'
import { PLANS } from './plans.fixtures.js'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-11-19T10:00:00Z')

test('the approved grace period is seven days, and only an explicit server restriction locks course actions', () => {
  assert.equal(GRACE_PERIOD_DAYS, 7)
  assert.deepEqual(RESTRICTED_STATUSES, ['GRACE', 'EXPIRED', 'SUSPENDED'])
  assert.equal(courseActionsLocked({ status: 'GRACE', courseManagementLocked: true }), true)
  // A status on its own is not a restriction: the server decides what an owner may do after a period ends.
  for (const status of [...RESTRICTED_STATUSES, 'ACTIVE', 'EXPIRING_SOON', 'LEGACY', 'NONE', 'PENDING_ACTIVATION', undefined]) assert.equal(courseActionsLocked({ status }), false, String(status))
  // No record and a failed load are never read as a restriction.
  assert.equal(courseActionsLocked(null), false)
  assert.equal(courseActionsLocked(undefined), false)
  assert.equal(subscriptionStatus('LEGACY').tone, 'sky')
  assert.ok(STUDENT_COUNT_RULES.active.includes('مرة واحدة'))
})

test('grace state needs an explicit GRACE status and the server end date', () => {
  assert.equal(graceState(null, NOW), null)
  assert.equal(graceState({ status: 'GRACE' }, NOW), null)
  assert.equal(graceState({ status: 'ACTIVE', graceEndsAt: '2026-11-26' }, NOW), null)
  assert.equal(graceState({ status: 'GRACE', graceEndsAt: 'not a date' }, NOW), null)
  const full = graceState({ status: 'GRACE', graceEndsAt: new Date(NOW + 7 * DAY).toISOString() }, NOW)
  assert.deepEqual([full.daysLeft, full.totalDays], [7, 7])
  const partial = graceState({ status: 'GRACE', graceEndsAt: new Date(NOW + 2.5 * DAY).toISOString() }, NOW)
  assert.equal(partial.daysLeft, 3)
  const over = graceState({ status: 'GRACE', graceEndsAt: new Date(NOW - DAY).toISOString() }, NOW)
  assert.equal(over.daysLeft, 0)
  // A server date further out than the approved period is capped at the period for display.
  assert.equal(graceState({ status: 'GRACE', graceEndsAt: new Date(NOW + 30 * DAY).toISOString() }, NOW).daysLeft, 7)
})

test('locking the action menu disables every action and appends the note; unlocked lists are returned as they are', () => {
  const actions = [{ label: 'تعديل', onClick() {} }, { label: 'حذف', danger: true, onClick() {} }]
  assert.equal(lockCourseActions(actions, false), actions)
  const locked = lockCourseActions(actions, true)
  assert.equal(locked.length, 3)
  assert.ok(locked.slice(0, 2).every((a) => a.disabled === true))
  assert.equal(locked[1].danger, true)
  assert.deepEqual([locked[2].label, locked[2].disabled], [COURSE_LOCK_NOTE, true])
  assert.equal(actions[0].disabled, undefined)
})

test('plan-change states and the pending change come from the server only', () => {
  assert.deepEqual(Object.keys(PLAN_CHANGE_STATES), ['PENDING', 'SCHEDULED', 'APPROVED', 'REJECTED', 'CANCELLED'])
  assert.equal(planChangeState('SCHEDULED').tone, 'brand')
  assert.equal(planChangeState('DONE'), null)
  assert.equal(pendingPlanChange(null), null)
  assert.equal(pendingPlanChange({ planKey: 'starter' }), null)
  assert.equal(pendingPlanChange({ planKey: 'starter', pendingPlanChange: {} }), null)
  const change = pendingPlanChange({ planKey: 'starter', pendingPlanChange: { targetPlanKey: 'growth', state: 'SCHEDULED', effectiveDate: '2026-12-01', amountDue: 999, paymentState: 'PENDING_REVIEW' } }, PLANS)
  assert.equal(change.fromPlan.key, 'starter')
  assert.equal(change.toPlan.key, 'growth')
  assert.equal(change.state.label, 'مجدول')
  assert.equal(change.effectiveDate, '2026-12-01')
  assert.equal(change.amountDue, 999)
  const bare = pendingPlanChange({ planKey: 'starter', pendingPlanChange: { targetPlanKey: 'academy', amountDue: '999' } })
  assert.deepEqual([bare.state, bare.effectiveDate, bare.amountDue], [null, null, null])
})

test('the renewal-day note appears only for a server date on the 29th or later', () => {
  assert.equal(renewalDayNote(null), null)
  assert.equal(renewalDayNote('garbage'), null)
  assert.equal(renewalDayNote('2026-11-14'), null)
  assert.equal(renewalDayNote('2026-11-28'), null)
  assert.ok(renewalDayNote('2026-10-31').includes('31'))
  assert.ok(renewalDayNote('2026-11-30').includes('30'))
})

test('the upcoming invoice is read as issued and never summed or defaulted to zero', () => {
  assert.equal(upcomingInvoice(null), null)
  assert.equal(upcomingInvoice({ planKey: 'growth' }), null)
  const inv = upcomingInvoice({ upcomingInvoice: { planKey: 'growth', periodStart: '2026-12-01', periodEnd: '2026-12-31', baseAmount: 999, activeStudents: 146, studentLimit: 300, extraStudents: 0, extraStudentsCharge: 0, total: 999 } }, PLANS)
  assert.equal(inv.plan.key, 'growth')
  assert.deepEqual([inv.baseAmount, inv.extraStudents, inv.extraStudentsCharge, inv.total], [999, 0, 0, 999])
  const partial = upcomingInvoice({ upcomingInvoice: { planKey: 'nope', baseAmount: '999', total: NaN } })
  assert.deepEqual([partial.plan, partial.baseAmount, partial.total, partial.periodStart], [null, null, null, null])
})
