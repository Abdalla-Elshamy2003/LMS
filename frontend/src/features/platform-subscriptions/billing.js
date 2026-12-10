// Extension kept so Node's test runner can load this file as well as Vite.
import { INVOICE_STATES } from './subscription.js'

/**
 * Platform billing (invoices for the monthly rental, including extra-student charges) and sales settlements
 * (the 30/70 revenue share and its manual payouts). These are separate money flows and stay in separate
 * structures here. No endpoint exists yet (see BILLING_SETTLEMENTS_REQUIREMENTS.md): every helper returns null for
 * missing data, and none of them computes an amount. breakdownCheck() only reports whether the server's own
 * figures agree with each other; it never corrects them or fills a gap.
 */

/** Settlements are for the owners who receive the 70% share. Everyone else sees a notice, never figures. */
export const SETTLEMENT_ROLES = ['TEACHER', 'CENTER_ADMIN']
export const canViewSettlements = (role) => SETTLEMENT_ROLES.includes(role)

/** Every financial write or export stays off until the backend exposes it (server-side role checks included). */
export const BILLING_CAPABILITIES = {
  canExportInvoices: false,
  canRequestSettlement: false,
  reason: 'بانتظار ربط الواجهة الخلفية',
}

/** What an invoice is for. The rental and the first-payment bonus are told apart; sales never appear here. */
export const INVOICE_KINDS = {
  FIRST_PAYMENT: { label: 'اشتراك أول' },
  RENEWAL: { label: 'تجديد' },
}
export const invoiceKind = (key) => INVOICE_KINDS[key] || null

export const PAYMENT_METHODS = {
  INSTAPAY: { label: 'InstaPay' },
  BANK_TRANSFER: { label: 'تحويل بنكي' },
}
export const paymentMethod = (key) => PAYMENT_METHODS[key] || null

/** A manual payout of the owner's share, from request to reconciliation against the bank statement. */
export const PAYOUT_STATES = {
  REQUESTED: { label: 'بانتظار تحويل الإدارة', tone: 'amber' },
  TRANSFERRED: { label: 'تم التحويل · بانتظار المطابقة', tone: 'sky' },
  RECONCILED: { label: 'تمت المطابقة', tone: 'emerald' },
  DISPUTED: { label: 'قيد المراجعة', tone: 'rose' },
}
export const payoutState = (key) => PAYOUT_STATES[key] || null

export const PAYOUT_TABS = [
  { key: 'all', label: 'الكل', states: null },
  { key: 'pending', label: 'معلّقة', states: ['REQUESTED', 'DISPUTED'] },
  { key: 'paid', label: 'مدفوعة', states: ['TRANSFERRED', 'RECONCILED'] },
]

/** Settlement line kinds. Only SALE adds to the gross; the others are the refunds and adjustments list. */
export const LINE_KINDS = {
  SALE: { label: 'بيع مؤكد' },
  REFUND: { label: 'استرداد' },
  CHARGEBACK: { label: 'اعتراض دفع' },
  ADJUSTMENT: { label: 'تسوية يدوية' },
}
export const lineKind = (key) => LINE_KINDS[key] || null

export const INVOICE_FILTER_STATES = Object.entries(INVOICE_STATES).map(([value, s]) => ({ value, label: s.label, tone: s.tone }))

const monthOf = (iso) => (/^\d{4}-\d{2}/.test(String(iso || '')) ? String(iso).slice(0, 7) : null)

/** Billing months present in the returned invoices, newest first. Null when the list is unavailable. */
export function invoicePeriods(invoices) {
  if (!Array.isArray(invoices)) return null
  return [...new Set(invoices.map((i) => monthOf(i.periodStart)).filter(Boolean))].sort().reverse()
}

/** "2026-11" → "نوفمبر 2026" (Arabic month name, Western digits as in the references); null for anything else. */
export function periodLabel(period) {
  const m = String(period || '').match(/^(\d{4})-(\d{2})$/)
  if (!m || Number(m[2]) < 1 || Number(m[2]) > 12) return null
  const month = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString('ar-EG', { month: 'long', timeZone: 'UTC' })
  return `${month} ${m[1]}`
}

/** Client-side filtering of the returned invoices by payment state, billing month and free text. */
export function filterInvoices(invoices, { state = '', period = '', q = '' } = {}) {
  if (!Array.isArray(invoices)) return null
  const needle = String(q).trim().toLowerCase()
  return invoices.filter((inv) => {
    if (state && inv.paymentState !== state) return false
    if (period && monthOf(inv.periodStart) !== period) return false
    if (!needle) return true
    return [inv.number, inv.owner?.name, inv.reference].some((v) => String(v || '').toLowerCase().includes(needle))
  })
}

/** Payouts in a tab ('all' | 'pending' | 'paid'); null when the list is unavailable. */
export function payoutsInTab(payouts, tabKey) {
  if (!Array.isArray(payouts)) return null
  const tab = PAYOUT_TABS.find((t) => t.key === tabKey) || PAYOUT_TABS[0]
  return tab.states ? payouts.filter((p) => tab.states.includes(p.status)) : payouts
}

const isAmount = (n) => typeof n === 'number' && Number.isFinite(n)
const cents = (n) => Math.round(n * 100)
/** Rounding of a share may differ by at most this much (EGP) from its percentage of the net. */
const SHARE_TOLERANCE = 1

/**
 * Whether the server's settlement summary agrees with itself. Returns null when any figure is missing (the UI then
 * shows "unavailable"), otherwise { consistent, issues }. Checks, using only the server's own numbers:
 *  - gross − payment fees − taxes − refunds/adjustments = eligible net
 *  - platform share + owner share = eligible net
 *  - each share is within SHARE_TOLERANCE of the server's own percentage of the net (when percentages are sent)
 *  - paid + available + held = owner share, and outstanding = available + held
 * On any issue the UI must not present the totals as final; nothing is recomputed or corrected here.
 */
export function breakdownCheck(summary) {
  const s = summary || {}
  const b = s.balance || {}
  const needed = [s.grossCollections, s.paymentFees, s.taxes, s.refundsAndAdjustments, s.eligibleNet, s.platformShare, s.ownerShare,
    b.paid, b.available, b.held, b.outstanding]
  if (!needed.every(isAmount)) return null
  const issues = []
  if (cents(s.grossCollections) - cents(s.paymentFees) - cents(s.taxes) - cents(s.refundsAndAdjustments) !== cents(s.eligibleNet)) issues.push('NET')
  if (cents(s.platformShare) + cents(s.ownerShare) !== cents(s.eligibleNet)) issues.push('SHARES_SUM')
  if (isAmount(s.platformPercent) && isAmount(s.ownerPercent)) {
    const off = (share, percent) => Math.abs(share - (s.eligibleNet * percent) / 100) > SHARE_TOLERANCE
    if (off(s.platformShare, s.platformPercent) || off(s.ownerShare, s.ownerPercent)) issues.push('SHARES_PERCENT')
  }
  if (cents(b.paid) + cents(b.available) + cents(b.held) !== cents(s.ownerShare)) issues.push('BALANCE_SUM')
  if (cents(b.available) + cents(b.held) !== cents(b.outstanding)) issues.push('OUTSTANDING')
  return { consistent: issues.length === 0, issues }
}

export const BREAKDOWN_ISSUES = {
  NET: 'صافي التحصيلات لا يساوي الإجمالي بعد الخصومات',
  SHARES_SUM: 'حصة دروس ونصيبك لا يساويان الصافي',
  SHARES_PERCENT: 'الحصص لا تطابق النسب المعلنة',
  BALANCE_SUM: 'المسلّم والمتاح والمحجوز لا يساوون نصيبك',
  OUTSTANDING: 'الرصيد المستحق لا يساوي المتاح والمحجوز',
}
