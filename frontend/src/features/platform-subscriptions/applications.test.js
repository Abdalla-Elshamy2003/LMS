import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPlanSummary } from './contactPlanSummary.js'
import { planByKey } from './plans.js'
import {
  ACCOUNT_TYPES, PAYMENT_REVIEW_CAPABILITIES, PAYMENT_STATES, REJECT_REASONS, REVIEW_CAPABILITIES, UNAVAILABLE,
  applicationFromLead, applicationRef, countEntries, filterEntries, parsePlanLine, parseTeachersLine, proposedAccountType,
  rejectFormComplete, rejectReasonByCode, reviewStatus, statusesPresent, studentsFit, teachersFit, toEntry,
} from './applications.js'

const growth = planByKey('growth')
const lead = (over = {}) => ({
  id: 142, fullName: 'سارة أحمد', email: 'sara@example.com', phone: '0100', institutionType: 'أكاديمية أونلاين',
  expectedStudents: '200 - 500', message: '', status: 'NEW', createdAt: '2026-11-05T09:45:00Z', ...over,
})

test('a lead without the Contact summary header is an inquiry, whatever its message says', () => {
  assert.equal(applicationFromLead(lead({ message: 'عايزة أعرف تفاصيل المنصة' })), null)
  assert.equal(applicationFromLead(lead({ message: 'الخطة المطلوبة: Growth — 999 ج.م / شهرياً' })), null)
  assert.equal(applicationFromLead(lead({ message: null })), null)
})

test('an intact summary yields the plan, the teachers and the proposed account type', () => {
  const message = 'عندنا أكاديمية أونلاين.\n\n' + buildPlanSummary(growth, '3')
  const app = applicationFromLead(lead({ message }))
  assert.equal(app.plan.key, 'growth')
  assert.equal(app.expectedTeachers, 3)
  assert.equal(app.expectedStudents, '200 - 500')
  assert.equal(app.accountType, ACCOUNT_TYPES.CENTER_ADMIN)
  assert.equal(app.paymentState, PAYMENT_STATES.UNAVAILABLE)
})

test('an edited plan line or price gives no plan rather than a guess', () => {
  assert.equal(parsePlanLine('Growth — 499 ج.م / شهرياً'), null)
  assert.equal(parsePlanLine('Premium — 999 ج.م / شهرياً'), null)
  assert.equal(parsePlanLine('Growth'), null)
  assert.equal(parsePlanLine('Enterprise — سعر مخصّص')?.key, 'enterprise')
  const app = applicationFromLead(lead({ message: buildPlanSummary(growth, '').replace('999', '99') }))
  assert.notEqual(app, null, 'the header alone still marks an application')
  assert.equal(app.plan, null)
  assert.equal(app.expectedTeachers, null)
})

test('teachers must be a whole positive number', () => {
  assert.equal(parseTeachersLine('3'), 3)
  assert.equal(parseTeachersLine('0'), null)
  assert.equal(parseTeachersLine('3 مدرسين'), null)
  assert.equal(parseTeachersLine(null), null)
})

test('institution type only suggests an account type', () => {
  assert.equal(proposedAccountType('مدرس مستقل'), ACCOUNT_TYPES.TEACHER)
  assert.equal(proposedAccountType('مدرسة'), ACCOUNT_TYPES.CENTER_ADMIN)
  assert.equal(proposedAccountType(''), null)
})

test('usage fit is only stated when both the plan and the number are known', () => {
  assert.equal(studentsFit(growth, '200 - 500'), 'within')
  assert.equal(studentsFit(growth, '500 - 1,000'), 'over')
  assert.equal(studentsFit(growth, ''), null)
  assert.equal(studentsFit(planByKey('enterprise'), '1 - 50'), null)
  assert.equal(teachersFit(growth, 3), 'within')
  assert.equal(teachersFit(growth, 4), 'over')
  assert.equal(teachersFit(growth, null), null)
})

test('review status keeps unknown raw values and labels the only real one', () => {
  assert.equal(reviewStatus('NEW').label, 'جديد · لم تتم المراجعة')
  assert.equal(reviewStatus('SOMETHING_ELSE').label, 'SOMETHING_ELSE')
  assert.equal(reviewStatus(null), null)
})

test('counts, statuses and filters work over the real list only', () => {
  const entries = [
    toEntry(lead({ id: 1, message: buildPlanSummary(growth, '3') })),
    toEntry(lead({ id: 2, fullName: 'كريم عادل', institutionType: 'مدرس مستقل', message: buildPlanSummary(planByKey('starter'), '') })),
    toEntry(lead({ id: 3, fullName: 'هبة إبراهيم', email: 'heba@x.com', message: 'استفسار عام', createdAt: '2026-10-30T10:00:00Z' })),
  ]
  assert.deepEqual(countEntries(entries, new Date('2026-11-09T00:00:00Z')), { all: 3, applications: 2, inquiries: 1, thisMonth: 2 })
  assert.deepEqual(statusesPresent(entries), ['NEW'])
  assert.deepEqual(filterEntries(entries, { tab: 'applications' }).map((e) => e.lead.id), [1, 2])
  assert.deepEqual(filterEntries(entries, { tab: 'inquiries' }).map((e) => e.lead.id), [3])
  assert.deepEqual(filterEntries(entries, { plan: 'starter' }).map((e) => e.lead.id), [2])
  assert.deepEqual(filterEntries(entries, { q: 'heba' }).map((e) => e.lead.id), [3])
  assert.deepEqual(filterEntries(entries, { q: 'كريم' }).map((e) => e.lead.id), [2])
  assert.deepEqual(filterEntries(entries, { status: 'OTHER' }), [])
  assert.equal(filterEntries(entries, {}).length, 3)
})

test('phase 2 exposes no review actions and the reference is the real id', () => {
  assert.equal(REVIEW_CAPABILITIES.canApprove, false)
  assert.equal(REVIEW_CAPABILITIES.canReject, false)
  assert.equal(applicationRef(lead()), '#142')
  assert.equal(applicationFromLead(lead({ message: buildPlanSummary(growth, '') })).ref, '#142')
  assert.equal(UNAVAILABLE, 'غير متاح')
})

test('phase 4 exposes no payment verification actions', () => {
  assert.equal(PAYMENT_REVIEW_CAPABILITIES.canConfirm, false)
  assert.equal(PAYMENT_REVIEW_CAPABILITIES.canRejectReceipt, false)
})

test('rejection reasons use the backend reason codes, and OTHER needs a customer message', () => {
  assert.deepEqual(REJECT_REASONS.map((r) => r.code), ['AMOUNT_MISMATCH', 'TRANSFER_NOT_RECEIVED', 'RECEIPT_UNCLEAR', 'INCOMPLETE_DATA', 'OTHER'])
  assert.equal(rejectReasonByCode('RECEIPT_UNCLEAR').label, 'إيصال غير واضح')
  assert.equal(rejectReasonByCode('إيصال غير واضح'), null)
  assert.equal(rejectFormComplete('AMOUNT_MISMATCH', ''), true)
  assert.equal(rejectFormComplete('OTHER', '   '), false)
  assert.equal(rejectFormComplete('OTHER', 'سبب آخر'), true)
  assert.equal(rejectFormComplete('UNKNOWN', 'x'), false)
})
