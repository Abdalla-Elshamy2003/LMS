import assert from 'node:assert/strict'
import test from 'node:test'
import { INVOICE_STATES } from './subscription.js'
import {
  BREAKDOWN_ISSUES, INVOICE_FILTER_STATES, PAYOUT_TABS, breakdownCheck, canViewSettlements,
  invoiceKind, invoiceParams, payoutState, payoutsInTab, periodLabel,
} from './billing.js'

const ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'ACCOUNTANT', 'SUPPORT', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER', 'STUDENT', 'PARENT', 'CENTER_ADMIN']

// Synthetic fixtures for these tests only.
const summary = (over = {}) => ({
  grossCollections: 50000, paymentFees: 1000, taxes: 3000, refundsAndAdjustments: 0, eligibleNet: 46000,
  platformPercent: 30, ownerPercent: 70, platformShare: 13800, ownerShare: 32200,
  balance: { ownerShare: 32200, paid: 20000, available: 5200, held: 7000, outstanding: 12200 }, ...over,
})

test('only TEACHER and CENTER_ADMIN can view settlements', () => {
  assert.deepEqual(ROLES.filter(canViewSettlements), ['TEACHER', 'CENTER_ADMIN'])
  assert.equal(canViewSettlements(undefined), false)
})

test('status lists come from the shared enums and unknown keys stay unknown', () => {
  assert.deepEqual(INVOICE_FILTER_STATES.map((s) => s.value), Object.keys(INVOICE_STATES).filter((k) => k !== 'NOT_SUBMITTED'))
  assert.equal(invoiceKind('RENEWAL').label, 'تجديد')
  assert.equal(invoiceKind('SALE'), null, 'sales never appear as platform invoices')
  assert.equal(payoutState('RECONCILED').label, 'تمت المطابقة')
  assert.equal(payoutState('PAID'), null)
})

test('the invoice list asks the server only for the filters that are set', () => {
  assert.deepEqual(invoiceParams(), { page: 0, size: 25 })
  assert.deepEqual(invoiceParams({ state: 'VERIFIED', period: '2026-11', q: ' ahmed ', page: 2 }), { page: 2, size: 25, state: 'VERIFIED', period: '2026-11', q: 'ahmed' })
})

test('period labels: valid months only', () => {
  assert.match(periodLabel('2026-11'), /2026$/)
  assert.equal(periodLabel('2026-13'), null)
  assert.equal(periodLabel('November'), null)
  assert.equal(periodLabel(null), null)
})

test('payout tabs: pending = requested or disputed, paid = transferred or reconciled', () => {
  const payouts = [{ id: 1, status: 'RECONCILED' }, { id: 2, status: 'TRANSFERRED' }, { id: 3, status: 'REQUESTED' }, { id: 4, status: 'DISPUTED' }]
  assert.equal(payoutsInTab(null, 'all'), null)
  assert.deepEqual(payoutsInTab(payouts, 'pending').map((p) => p.id), [3, 4])
  assert.deepEqual(payoutsInTab(payouts, 'paid').map((p) => p.id), [1, 2])
  assert.deepEqual(payoutsInTab(payouts, 'nope').map((p) => p.id), [1, 2, 3, 4])
  assert.deepEqual(PAYOUT_TABS.map((t) => t.key), ['all', 'pending', 'paid'])
})

test('breakdown check: null when any figure is missing; consistent figures pass', () => {
  assert.equal(breakdownCheck(null), null)
  assert.equal(breakdownCheck(summary({ taxes: null })), null)
  assert.equal(breakdownCheck(summary({ balance: { paid: 1 } })), null)
  assert.deepEqual(breakdownCheck(summary()), { consistent: true, issues: [] })
  assert.deepEqual(breakdownCheck(summary({ platformPercent: undefined, ownerPercent: undefined })), { consistent: true, issues: [] })
})

test('breakdown check reports, but never corrects, inconsistent server figures', () => {
  assert.deepEqual(breakdownCheck(summary({ eligibleNet: 46500 })).issues, ['NET', 'SHARES_SUM', 'SHARES_PERCENT'])
  assert.deepEqual(breakdownCheck(summary({ ownerShare: 32000, platformShare: 14000 })).issues, ['SHARES_PERCENT'])
  assert.deepEqual(breakdownCheck(summary({ balance: { ownerShare: 32000, paid: 20000, available: 5200, held: 7000, outstanding: 12200 } })).issues, ['BALANCE_SUM'])
  assert.deepEqual(breakdownCheck(summary({ balance: { ownerShare: 32200, paid: 20000, available: 5200, held: 7000, outstanding: 12000 } })).issues, ['OUTSTANDING'])
  const s = summary({ eligibleNet: 1 })
  breakdownCheck(s)
  assert.equal(s.eligibleNet, 1, 'the input is not modified')
  assert.deepEqual(Object.keys(BREAKDOWN_ISSUES), ['NET', 'SHARES_SUM', 'SHARES_PERCENT', 'BALANCE_SUM', 'OUTSTANDING'])
})

test('breakdown check tolerates share rounding of up to 1 EGP, and decimal amounts', () => {
  const odd = summary({ grossCollections: 1001, paymentFees: 0, taxes: 0, eligibleNet: 1001, platformShare: 300.3, ownerShare: 700.7, balance: { ownerShare: 700.7, paid: 700.7, available: 0, held: 0, outstanding: 0 } })
  assert.deepEqual(breakdownCheck(odd), { consistent: true, issues: [] })
})
