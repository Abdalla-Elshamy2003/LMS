import { PLANS, planByKey } from './plans.js'

/**
 * My Platform Subscription ("اشتراكي"): the monthly rental a TEACHER or CENTER_ADMIN pays Droos.
 * Pure helpers only. No endpoint returns the subscription, usage or invoices yet, so every helper returns null
 * when any input is missing; the UI then shows "غير متاح" instead of a guess. The server owns every number.
 */

/** The only roles that rent the platform. Everyone else gets no navigation item and an in-page notice. */
export const SUBSCRIBER_ROLES = ['TEACHER', 'CENTER_ADMIN']
export const canViewSubscription = (role) => SUBSCRIBER_ROLES.includes(role)

/** Renewal and plan change stay disabled until the backend endpoints exist (see MY_SUBSCRIPTION_REQUIREMENTS.md). */
export const SUBSCRIPTION_CAPABILITIES = {
  canRenew: false,
  canRequestPlanChange: false,
  reason: 'بانتظار ربط الواجهة الخلفية',
}

/** Usage at or above this share of a limit is flagged, as in the approved references. */
export const WARNING_PERCENT = 90

/** Subscription status as the backend will send it (proposed enum). */
export const SUBSCRIPTION_STATUS = {
  NONE: { label: 'لا يوجد اشتراك', tone: 'ink' },
  PENDING_ACTIVATION: { label: 'بانتظار التفعيل', tone: 'sky' },
  ACTIVE: { label: 'نشط', tone: 'emerald' },
  EXPIRING_SOON: { label: 'ينتهي قريباً', tone: 'amber' },
  GRACE: { label: 'فترة سماح', tone: 'amber' },
  EXPIRED: { label: 'منتهي', tone: 'rose' },
  SUSPENDED: { label: 'موقوف', tone: 'rose' },
  /** An owner from before the plans existed; classified only by the server, never restricted by the UI. */
  LEGACY: { label: 'عميل حالي قبل الباقات', tone: 'sky' },
}

/** Payment state of one platform invoice (proposed enum), kept apart from the subscription status. */
export const INVOICE_STATES = {
  NOT_SUBMITTED: { label: 'لم يتم الدفع', tone: 'ink' },
  PENDING_REVIEW: { label: 'بانتظار مراجعة الدفع', tone: 'sky' },
  VERIFIED: { label: 'دفع مؤكد', tone: 'emerald' },
  REJECTED: { label: 'إيصال مرفوض', tone: 'rose' },
}

export const subscriptionStatus = (key) => SUBSCRIPTION_STATUS[key] || null
export const invoiceState = (key) => INVOICE_STATES[key] || null

/** Wording that differs between a teacher's own academy and a center's shared pool. */
export const ROLE_COPY = {
  TEACHER: {
    seatsLabel: 'المدرسين',
    seatsHint: 'حسابك كمدرس هو المقعد الوحيد في خطتك.',
    storageHint: 'مساحة مكتبتك من الفيديوهات والملفات.',
    separationNote: 'نسبة المبيعات (30% للمنصة و70% لك من صافي التحصيل) منفصلة تماماً عن إيجار المنصة الشهري.',
  },
  CENTER_ADMIN: {
    seatsLabel: 'مدرسو السنتر',
    seatsHint: 'إضافة مدرس بعد الوصول للحد تحتاج ترقية الخطة.',
    storageHint: 'مساحة مشتركة بين كل مدرسي السنتر.',
    separationNote: 'اشتراك المنصة منفصل عن صفحة «الحسابات» الخاصة بإيرادات ومصروفات السنتر.',
  },
}
export const roleCopy = (role) => ROLE_COPY[role] || null

const isCount = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0

/** Rounded share of a limit, or null when either side is unknown. */
export function usagePercent(used, limit) {
  if (!isCount(used) || !isCount(limit) || limit === 0) return null
  return Math.round((used / limit) * 100)
}

/** A meter's level: ok, warning (>= 90%), full or over. Null when the figures are unknown. */
export function meterLevel(used, limit) {
  const percent = usagePercent(used, limit)
  if (percent == null) return null
  if (used > limit) return 'over'
  if (used === limit) return 'full'
  return percent >= WARNING_PERCENT ? 'warning' : 'ok'
}

/** Active students above the plan's limit (0 when within it). Null for an unknown plan, Enterprise or count. */
export function extraStudents(plan, activeStudents) {
  if (!plan || plan.custom || !isCount(activeStudents)) return null
  return Math.max(0, activeStudents - plan.studentLimit)
}

export function extraStudentsCharge(plan, activeStudents) {
  const extra = extraStudents(plan, activeStudents)
  return extra == null ? null : extra * plan.extraStudentPrice
}

/** Base fee plus extra-student charge for the next cycle. Null unless both the plan and the count are known. */
export function nextInvoiceEstimate(plan, activeStudents) {
  const charge = extraStudentsCharge(plan, activeStudents)
  if (charge == null) return null
  return { base: plan.monthlyPrice, extra: extraStudents(plan, activeStudents), charge, total: plan.monthlyPrice + charge }
}

/**
 * A center's teacher seats against its plan, read only from the server's limits response (never from a count the
 * page makes itself). Null when either figure is unknown, so nothing is shown. Levels: ok, near (one seat left or
 * >= 90%), full, over. Informational only: the server enforces the limit when a teacher is created.
 */
export function teacherLimitState(seats) {
  const used = seats?.used
  const limit = seats?.limit
  const level = meterLevel(used, limit)
  if (level == null) return null
  const remaining = Math.max(0, limit - used)
  const near = level === 'warning' || (level === 'ok' && limit > 1 && remaining === 1)
  return { used, limit, remaining, level: near ? 'near' : level }
}

/** The current billing period and next renewal as the server sent them; each part is null when missing. */
export function billingPeriod(subscription) {
  return {
    start: subscription?.currentPeriodStart || null,
    end: subscription?.currentPeriodEnd || null,
    nextRenewal: subscription?.nextRenewalDate || null,
  }
}

/**
 * The latest renewal payment, from the invoices list (newest first, as the server returns it).
 * null = invoices unavailable; { invoice: null } = none submitted yet; otherwise the invoice and its known state.
 */
export function latestRenewalState(invoices) {
  if (!Array.isArray(invoices)) return null
  const invoice = invoices[0] || null
  return { invoice, state: invoice ? invoiceState(invoice.paymentState) : null }
}

/** "1.5 GB" from a byte count, or null. Decimal units, matching how storage is sold. */
export function fmtBytes(bytes) {
  if (!isCount(bytes)) return null
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let i = 0
  while (value >= 1000 && i < units.length - 1) { value /= 1000; i += 1 }
  return `${Math.round(value * 10) / 10} ${units[i]}`
}

/**
 * The catalogue plans offered for a plan-change request. A teacher sees the priced plans; a center also sees
 * Enterprise for more than 5 teachers. The current plan is marked only when the backend has said which it is.
 */
export function planChangeOptions(role, currentPlanKey = null) {
  if (!canViewSubscription(role)) return []
  const current = planByKey(currentPlanKey)
  return PLANS
    .filter((p) => role === 'CENTER_ADMIN' || !p.custom)
    .map((plan) => ({ plan, current: current?.key === plan.key }))
}

/* ------------------------------------------------------------------------------------------------------------------
 * Agreed rules (designs 18-22, November 2026). Display-state helpers only: the server owns the status, every date
 * and every amount. Nothing below infers a status from a missing record or a failed request.
 * ---------------------------------------------------------------------------------------------------------------- */

/** The approved grace period after a paid period ends: read-only course management, then suspension. */
export const GRACE_PERIOD_DAYS = 7

/** Statuses the server may send that show course management as locked. LEGACY and ACTIVE are never in this list. */
export const RESTRICTED_STATUSES = ['GRACE', 'EXPIRED', 'SUSPENDED']

/** The agreed definition behind the active-student meter and the extra-student charge (approved). */
export const STUDENT_COUNT_RULES = {
  active: 'الطالب النشط = أي طالب مشترك في كورس واحد على الأقل، وبيتحسب مرة واحدة حتى لو في أكتر من كورس عندك.',
  extra: 'الطالب الإضافي = النشط اللي فوق حد خطتك، وبيتحسب بسعر الطالب الإضافي في الفاتورة اللي بيحسبها الخادم.',
}

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * The grace countdown (design 18), from the server's own end date. Null unless the status is explicitly GRACE and
 * `graceEndsAt` was sent, so an owner with no subscription record is never shown a grace period.
 */
export function graceState(subscription, now = Date.now()) {
  if (subscription?.status !== 'GRACE' || !subscription.graceEndsAt) return null
  const end = new Date(subscription.graceEndsAt).getTime()
  if (!Number.isFinite(end)) return null
  const daysLeft = Math.min(GRACE_PERIOD_DAYS, Math.max(0, Math.ceil((end - now) / DAY_MS)))
  return { endsAt: subscription.graceEndsAt, daysLeft, totalDays: GRACE_PERIOD_DAYS }
}

/** Whether course-management actions are shown locked: only for an explicit restricted status from the server. */
export const courseActionsLocked = (subscription) => RESTRICTED_STATUSES.includes(subscription?.status)

export const COURSE_LOCK_NOTE = 'مقفول لحد ما تجدّد الباقة. الطلاب مش متأثرين.'

/**
 * The course action menu while locked: every action disabled plus the lock note as a last, disabled entry.
 * Returns the same list untouched when not locked, so legacy and active owners see exactly what they had.
 */
export function lockCourseActions(actions, locked) {
  if (!locked) return actions
  return [...actions.map((a) => (a ? { ...a, disabled: true } : a)), { label: COURSE_LOCK_NOTE, disabled: true, onClick: () => {} }]
}

/** Plan-change request states as the server will send them (proposed enum, see AGREED_RULES_REQUIREMENTS.md). */
export const PLAN_CHANGE_STATES = {
  PENDING: { label: 'بانتظار مراجعة الدفع', tone: 'sky' },
  SCHEDULED: { label: 'مجدول', tone: 'brand' },
  APPROVED: { label: 'تم التطبيق', tone: 'emerald' },
  REJECTED: { label: 'مرفوض', tone: 'rose' },
}
export const planChangeState = (key) => PLAN_CHANGE_STATES[key] || null

/**
 * The owner's pending plan change (designs 21, 22) with both plans resolved from the catalogue. Null when the server
 * sent none. The effective date and the amount are the server's; nothing is computed from "first of next month".
 */
export function pendingPlanChange(subscription) {
  const change = subscription?.pendingPlanChange
  if (!change?.targetPlanKey) return null
  return {
    ...change,
    fromPlan: planByKey(subscription.planKey),
    toPlan: planByKey(change.targetPlanKey),
    stateKey: change.state || null,
    state: planChangeState(change.state),
    effectiveDate: change.effectiveDate || null,
    amountDue: typeof change.amountDue === 'number' ? change.amountDue : null,
  }
}

/**
 * The agreed wording for a renewal day that shorter months lack (design 22). Only for a server-sent renewal date on
 * the 29th or later; the server still decides the actual date.
 */
export function renewalDayNote(nextRenewalDate) {
  if (!nextRenewalDate) return null
  const date = new Date(nextRenewalDate)
  if (!Number.isFinite(date.getTime())) return null
  const day = date.getUTCDate()
  if (day < 29) return null
  return `يوم تجديدك ${day} — الشهر اللي مفيهوش يوم ${day} بيخلص آخر يوم فيه.`
}

const amountOrNull = (n) => (typeof n === 'number' && Number.isFinite(n) ? n : null)

/**
 * The server's own preview of the next invoice (design 22), or null until it is sent. Every figure is taken as
 * issued; nothing is added up here, and the catalogue estimate in nextInvoiceEstimate stays separate.
 */
export function upcomingInvoice(subscription) {
  const inv = subscription?.upcomingInvoice
  if (!inv) return null
  return {
    plan: planByKey(inv.planKey),
    periodStart: inv.periodStart || null,
    periodEnd: inv.periodEnd || null,
    baseAmount: amountOrNull(inv.baseAmount),
    activeStudents: amountOrNull(inv.activeStudents),
    studentLimit: amountOrNull(inv.studentLimit),
    extraStudents: amountOrNull(inv.extraStudents),
    extraStudentsCharge: amountOrNull(inv.extraStudentsCharge),
    total: amountOrNull(inv.total),
  }
}
