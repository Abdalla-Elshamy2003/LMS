// Extension kept so Node's test runner can load this file as well as Vite.
import { PLANS, planByKey } from './plans.js'
import { INVOICE_STATES, SUBSCRIPTION_STATUS } from './subscription.js'

/**
 * Super Admin «اشتراكات المنصة»: every teacher's and center's platform rental. No admin endpoint exists yet
 * (see PLATFORM_ADMIN_REQUIREMENTS.md), so the tab receives null for both the list and the summary and shows
 * "غير متاح". Every helper here returns null for missing data, never 0: an empty platform and an unknown one
 * must look different. Totals and the plan distribution come from the server's summary, not from a list page.
 */

export const OWNER_TYPES = {
  TEACHER: { key: 'TEACHER', label: 'مدرس' },
  CENTER_ADMIN: { key: 'CENTER_ADMIN', label: 'سنتر' },
}
export const ownerType = (key) => OWNER_TYPES[key] || null

/** Admin actions stay off until the backend exposes them, restricted to SUPER_ADMIN on the server. */
export const ADMIN_SUBSCRIPTION_CAPABILITIES = {
  canRecordRenewal: false,
  canChangePlan: false,
  canPause: false,
  reason: 'إدارة الاشتراكات بانتظار ربط الواجهة الخلفية، وستقتصر على مدير المنصة من جهة الخادم.',
}

/** Statuses and payment states that put a subscription on the "needs attention" list. */
const ATTENTION_STATUSES = ['EXPIRING_SOON', 'GRACE', 'EXPIRED', 'SUSPENDED']
const ATTENTION_PAYMENTS = ['PENDING_REVIEW', 'REJECTED']

export const DEFAULT_ADMIN_FILTERS = { q: '', status: '', plan: '', ownerType: '', payment: '' }

/** Filter options built from the catalogue and the proposed enums, so nothing is listed twice. */
export const FILTER_OPTIONS = {
  status: Object.entries(SUBSCRIPTION_STATUS).filter(([k]) => k !== 'NONE').map(([value, s]) => ({ value, label: s.label })),
  plan: PLANS.map((p) => ({ value: p.key, label: p.name })),
  ownerType: Object.values(OWNER_TYPES).map((o) => ({ value: o.key, label: o.label })),
  payment: Object.entries(INVOICE_STATES).map(([value, s]) => ({ value, label: s.label })),
}

const matchesQuery = (row, q) => {
  const needle = String(q || '').trim().toLowerCase()
  return !needle || String(row.ownerName || '').toLowerCase().includes(needle)
}

/** Client-side filtering of the rows the server returned; null when the list itself is unavailable. */
export function filterSubscriptions(rows, filters) {
  if (!Array.isArray(rows)) return null
  const f = { ...DEFAULT_ADMIN_FILTERS, ...filters }
  return rows.filter((row) => {
    if (f.status && row.status !== f.status) return false
    if (f.plan && planByKey(row.planKey)?.key !== f.plan) return false
    if (f.ownerType && row.ownerType !== f.ownerType) return false
    if (f.payment && row.paymentState !== f.payment) return false
    return matchesQuery(row, f.q)
  })
}

/** The rows an admin should look at first, in list order; null when the list is unavailable. */
export function needsAttention(rows) {
  if (!Array.isArray(rows)) return null
  return rows.filter((r) => ATTENTION_STATUSES.includes(r.status) || ATTENTION_PAYMENTS.includes(r.paymentState))
}

const isCount = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0

/**
 * The plan distribution from the server's summary `planCounts` ({ starter: 17, ... }), in catalogue order with
 * rounded shares. Null unless every plan has a count, so a partial answer is never drawn as a complete one.
 */
export function planDistribution(planCounts) {
  if (!planCounts || !PLANS.every((p) => isCount(planCounts[p.key]))) return null
  const total = PLANS.reduce((sum, p) => sum + planCounts[p.key], 0)
  return PLANS.map((plan) => ({
    plan,
    count: planCounts[plan.key],
    percent: total === 0 ? 0 : Math.round((planCounts[plan.key] / total) * 100),
  }))
}

/** One summary figure: the server's number, or null when it did not send one. */
export const summaryValue = (summary, key) => (isCount(summary?.[key]) ? summary[key] : null)
