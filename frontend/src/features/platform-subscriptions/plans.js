/**
 * The approved platform rental catalogue: what a teacher or a center pays Droos each month.
 * This is the only file that states a plan's price or limits; every pricing surface reads from here.
 * "Academy" is the plan a center (CENTER_ADMIN) subscribes to, not a new role.
 */
export const PLANS = [
  { key: 'starter', name: 'Starter', monthlyPrice: 499, teacherLimit: 1, studentLimit: 100, storage: { value: 100, unit: 'GB' }, extraStudentPrice: 10 },
  { key: 'growth', name: 'Growth', monthlyPrice: 999, teacherLimit: 3, studentLimit: 300, storage: { value: 300, unit: 'GB' }, extraStudentPrice: 7 },
  { key: 'academy', name: 'Academy', monthlyPrice: 1999, teacherLimit: 5, studentLimit: 600, storage: { value: 1, unit: 'TB' }, extraStudentPrice: 5 },
  { key: 'enterprise', name: 'Enterprise', custom: true },
]

/** Days added to the first confirmed payment, once per owner. Not a free trial: nothing runs before payment review. */
export const BONUS_DAYS = 14

/** Sales revenue share, from eligible net collections (after payment fees and taxes). Separate from the monthly rental. */
export const REVENUE_SHARE = { platformPercent: 30, ownerPercent: 70 }

export const BONUS_RULE = `أول دفعة مؤكدة = شهر + ${BONUS_DAYS} يوم هدية`

/** The plan for a key from a link like /contact?plan=growth; null for anything unknown. */
export const planByKey = (key) => PLANS.find((p) => p.key === String(key || '').trim().toLowerCase()) || null

/**
 * "1,999 ج.م". The approved references write prices with Western digits and a comma group separator, so this
 * deliberately differs from lib/format's fmtMoney (Arabic-Indic digits) and is only used for the plan catalogue.
 */
export const fmtPlanMoney = (n) => `${Number(n).toLocaleString('en-US')} ج.م`

/** "999 ج.م / شهرياً", or the custom-price wording for Enterprise. */
export const planPriceLabel = (plan) => (plan?.custom ? 'سعر مخصّص' : `${fmtPlanMoney(plan.monthlyPrice)} / شهرياً`)

export const teachersLabel = (n) => (n === 1 ? 'مدرس واحد' : `${n} مدرسين`)

export const storageLabel = (plan) => (plan.storage.unit === 'TB' ? `${plan.storage.value} تيرابايت` : `${plan.storage.value} جيجابايت`)

/** "100 GB" / "1 TB" for tight table cells (render inside dir="ltr"). */
export const storageShort = (plan) => `${plan.storage.value} ${plan.storage.unit}`

/** Lower bound of an existing Contact student range such as "200 - 500" or "أكثر من 1,000"; null when there is none. */
export function rangeLowerBound(range) {
  const match = String(range || '').replace(/,/g, '').match(/\d+/)
  return match ? Number(match[0]) : null
}

/**
 * The hint shown under the existing "expected students" select once a plan is chosen: the plan's limit and the
 * per-student price above it, flagged when the chosen range already starts above the limit.
 */
export function studentRangeHint(plan, range) {
  if (!plan || plan.custom) return null
  const low = rangeLowerBound(range)
  return {
    text: `الحد ${plan.studentLimit} طالب نشط في خطة ${plan.name}، وفوقهم ${plan.extraStudentPrice} ج.م لكل طالب شهرياً`,
    overLimit: low != null && low > plan.studentLimit,
  }
}

/** Whether an expected-teachers count exceeds the chosen plan's seats (never for Enterprise or an empty value). */
export function teachersOverLimit(plan, expectedTeachers) {
  if (!plan || plan.custom) return false
  const n = Number(expectedTeachers)
  return Number.isFinite(n) && n > plan.teacherLimit
}
