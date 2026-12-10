import assert from 'node:assert/strict'
import test from 'node:test'
import { INVOICE_STATES } from './subscription.js'
import {
  BILLING_CAPABILITIES, BREAKDOWN_ISSUES, INVOICE_FILTER_STATES, PAYOUT_TABS, breakdownCheck, canViewSettlements, filterInvoices,
  invoiceKind, invoicePeriods, payoutState, payoutsInTab, periodLabel,
} from './billing.js'

const ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'ACCOUNTANT', 'SUPPORT', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER', 'STUDENT', 'PARENT', 'CENTER_ADMIN']

// Synthetic fixtures for these tests only.
const invoices = [
  { id: 1, number: 'TEST-1', owner: { name: 'Test Academy' }, periodStart: '2026-11-02', paymentState: 'VERIFIED', reference: 'REF-A' },
  { id: 2, number: 'TEST-2', owner: { name: 'Test Teacher' }, periodStart: '2026-11-05', paymentState: 'PENDING_REVIEW', reference: 'REF-B' },
  { id: 3, number: 'TEST-3', owner: { name: 'Test Center' }, periodStart: '2026-10-09', paymentState: 'REJECTED', reference: null },
  { id: 4, number: 'TEST-4', owner: null, periodStart: null, paymentState: 'VERIFIED' },
]
const summary = (over = {}) => ({
  grossCollections: 50000, paymentFees: 1000, taxes: 3000, refundsAndAdjustments: 0, eligibleNet: 46000,
  platformPercent: 30, ownerPercent: 70, platformShare: 13800, ownerShare: 32200,
  balance: { paid: 20000, available: 5200, held: 7000, outstanding: 12200 }, ...over,
})

test('only TEACHER and CENTER_ADMIN can view settlements', () => {
  assert.deepEqual(ROLES.filter(canViewSettlements), ['TEACHER', 'CENTER_ADMIN'])
  assert.equal(canViewSettlements(undefined), false)
})

test('every financial write and export stays disabled', () => {
  assert.equal(BILLING_CAPABILITIES.canExportInvoices, false)
  assert.equal(BILLING_CAPABILITIES.canRequestSettlement, false)
})

test('status lists come from the shared enums and unknown keys stay unknown', () => {
  assert.deepEqual(INVOICE_FILTER_STATES.map((s) => s.value), Object.keys(INVOICE_STATES))
  assert.equal(invoiceKind('RENEWAL').label, 'تجديد')
  assert.equal(invoiceKind('SALE'), null, 'sales never appear as platform invoices')
  assert.equal(payoutState('RECONCILED').label, 'تمت المطابقة')
  assert.equal(payoutState('PAID'), null)
})

test('invoice periods and filters work over returned rows only; unavailable stays null', () => {
  assert.equal(invoicePeriods(null), null)
  assert.deepEqual(invoicePeriods(invoices), ['2026-11', '2026-10'])
  assert.equal(filterInvoices(null, {}), null)
  const ids = (f) => filterInvoices(invoices, f).map((i) => i.id)
  assert.deepEqual(ids({}), [1, 2, 3, 4])
  assert.deepEqual(ids({ state: 'VERIFIED' }), [1, 4])
  assert.deepEqual(ids({ period: '2026-11' }), [1, 2])
  assert.deepEqual(ids({ q: 'teacher' }), [2])
  assert.deepEqual(ids({ q: 'ref-a' }), [1])
  assert.deepEqual(ids({ q: 'test-3', state: 'VERIFIED' }), [])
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
  assert.deepEqual(breakdownCheck(summary({ ownerShare: 32000, platformShare: 14000 })).issues, ['SHARES_PERCENT', 'BALANCE_SUM'])
  assert.deepEqual(breakdownCheck(summary({ balance: { paid: 20000, available: 5200, held: 7000, outstanding: 12000 } })).issues, ['OUTSTANDING'])
  const s = summary({ eligibleNet: 1 })
  breakdownCheck(s)
  assert.equal(s.eligibleNet, 1, 'the input is not modified')
  assert.deepEqual(Object.keys(BREAKDOWN_ISSUES), ['NET', 'SHARES_SUM', 'SHARES_PERCENT', 'BALANCE_SUM', 'OUTSTANDING'])
})

test('breakdown check tolerates share rounding of up to 1 EGP, and decimal amounts', () => {
  const odd = summary({ grossCollections: 1001, paymentFees: 0, taxes: 0, eligibleNet: 1001, platformShare: 300.3, ownerShare: 700.7, balance: { paid: 700.7, available: 0, held: 0, outstanding: 0 } })
  assert.deepEqual(breakdownCheck(odd), { consistent: true, issues: [] })
})
