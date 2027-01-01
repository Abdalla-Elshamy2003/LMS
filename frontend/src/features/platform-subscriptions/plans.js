/**
 * The platform rental catalogue: what a teacher or a center pays Droos each month. The published catalogue on the
 * server is the only source of a price or a limit; this file turns its rows into the shape every pricing surface
 * reads, and formats them. There is deliberately no fallback list: a failed load shows an error, never old prices.
 *
 * A limit is a number, Infinity when the server says UNLIMITED, or null when the terms do not state it. Null is
 * "unknown" and is always worded that way, never as unlimited.
 */

const finite = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : null)

function limitValue(limit) {
  if (limit?.mode === 'UNLIMITED') return Infinity
  return limit?.mode === 'LIMITED' ? finite(limit.value) : null
}

/** One catalogue row (public, signed-in or admin) as the UI's plan. */
export function toPlan(row) {
  const catalogue = row.catalogue || {}
  const terms = catalogue.terms || {}
  return {
    id: row.id,
    code: row.code,
    key: catalogue.key || String(row.code || '').toLowerCase(),
    name: row.name,
    custom: catalogue.pricingMode === 'QUOTE',
    monthlyPrice: row.price == null ? null : finite(Number(row.price)),
    currency: row.currency || 'EGP',
    teacherLimit: limitValue(terms.teacherSeats),
    studentLimit: limitValue(terms.activeStudents),
    storageBytes: limitValue(terms.storageBytes),
    extraStudentPrice: terms.additionalStudentPrice == null ? null : finite(Number(terms.additionalStudentPrice)),
    accountTypes: terms.eligibleAccountTypes || null,
    availability: catalogue.availability || null,
    purchasable: catalogue.purchasable === true,
  }
}
export const toPlans = (rows) => (Array.isArray(rows) ? rows.map(toPlan) : [])

/** Days added to the first confirmed payment, once per owner. Not a free trial: nothing runs before payment review. */
export const BONUS_DAYS = 14

/** Sales revenue share, from eligible net collections (after payment fees and taxes). Separate from the monthly rental. */
export const REVENUE_SHARE = { platformPercent: 30, ownerPercent: 70 }

export const BONUS_RULE = `أول دفعة مؤكدة = شهر + ${BONUS_DAYS} يوم هدية`

/** The plan for a key from a link like /contact?plan=growth; null for anything the catalogue does not hold. */
export function findPlan(plans, key) {
  const wanted = String(key || '').trim().toLowerCase()
  return (wanted && plans?.find((p) => p.key === wanted)) || null
}

/** The plans this kind of owner may take ('TEACHER', or a center for anyone else). */
export const plansFor = (plans, ownerRole) => plans.filter((p) => p.accountTypes?.includes(ownerRole === 'TEACHER' ? 'TEACHER' : 'CENTER'))

export const currencyLabel = (currency = 'EGP') => (currency === 'EGP' ? 'ج.م' : currency)

/** "1,999": Western digits with a comma group separator, as the approved references write prices. */
export const fmtPlanNumber = (n) => Number(n).toLocaleString('en-US')

/** "1,999 ج.م". Differs on purpose from lib/format's fmtMoney (Arabic-Indic digits); for platform plans only. */
export const fmtPlanMoney = (n, currency = 'EGP') => `${n < 0 ? `\u2066${fmtPlanNumber(n)}\u2069` : fmtPlanNumber(n)} ${currencyLabel(currency)}`

/** "999 ج.م / شهرياً", the custom-price wording for a quote plan, or a plain "not available". */
export function planPriceLabel(plan) {
  if (plan?.custom) return 'سعر مخصّص'
  return plan?.monthlyPrice == null ? 'السعر غير متاح' : `${fmtPlanMoney(plan.monthlyPrice, plan.currency)} / شهرياً`
}

export const UNSTATED = 'غير محدد'
const counted = (n, unlimited, words) => (n == null ? UNSTATED : n === Infinity ? unlimited : words(n))

export const teachersLabel = (n) => counted(n, 'مدرسين بدون حد', (v) => (v === 1 ? 'مدرس واحد' : v > 10 ? `${fmtPlanNumber(v)} مدرس` : `${v} مدرسين`))
export const studentsLabel = (n) => counted(n, 'طلاب بدون حد', (v) => `${fmtPlanNumber(v)} طالب نشط`)
export const extraStudentLabel = (plan) => (plan.extraStudentPrice == null ? UNSTATED : fmtPlanMoney(plan.extraStudentPrice, plan.currency))
/** A bare figure for table cells. */
export const limitLabel = (n) => counted(n, 'بدون حد', fmtPlanNumber)

/** Bytes per unit. Storage is sold in decimal units; every place that shows or enters it goes through these. */
export const STORAGE_UNITS = { GB: 1e9, TB: 1e12 }

function storageParts(bytes) {
  const unit = bytes >= STORAGE_UNITS.TB ? 'TB' : 'GB'
  return { value: Math.round((bytes / STORAGE_UNITS[unit]) * 100) / 100, unit }
}

/** "100 GB" / "1 TB" for tight cells (render inside dir="ltr"). */
export const storageShort = (plan) => counted(plan.storageBytes, 'بدون حد', (b) => { const s = storageParts(b); return `${s.value} ${s.unit}` })

export const storageLabel = (plan) => counted(plan.storageBytes, 'بدون حد', (b) => {
  const s = storageParts(b)
  return `${s.value} ${s.unit === 'TB' ? 'تيرابايت' : 'جيجابايت'}`
})

/** Lower bound of an existing Contact student range such as "200 - 500" or "أكثر من 1,000"; null when there is none. */
export function rangeLowerBound(range) {
  const match = String(range || '').replace(/,/g, '').match(/\d+/)
  return match ? Number(match[0]) : null
}

/**
 * The hint under the "expected students" select once a plan is chosen: the plan's limit and the per-student price
 * above it, flagged when the chosen range already starts above the limit. Null when the plan states no finite limit.
 */
export function studentRangeHint(plan, range) {
  if (!plan || plan.custom || finite(plan.studentLimit) == null) return null
  const low = rangeLowerBound(range)
  const extra = plan.extraStudentPrice == null ? '' : `، وفوقهم ${extraStudentLabel(plan)} لكل طالب شهرياً`
  return {
    text: `الحد ${studentsLabel(plan.studentLimit)} في خطة ${plan.name}${extra}`,
    overLimit: low != null && low > plan.studentLimit,
  }
}

/** Whether an expected-teachers count exceeds the chosen plan's stated seats. */
export function teachersOverLimit(plan, expectedTeachers) {
  if (!plan || plan.custom || plan.teacherLimit == null) return false
  const n = Number(expectedTeachers)
  return Number.isFinite(n) && n > plan.teacherLimit
}
