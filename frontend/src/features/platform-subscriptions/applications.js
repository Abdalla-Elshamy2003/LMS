// Extension kept so Node's test runner can load this file as well as Vite.
import { PLANS, planByKey, planPriceLabel, rangeLowerBound, teachersOverLimit } from './plans.js'
import { SUMMARY_HEADER } from './contactPlanSummary.js'

/**
 * Reads a subscription application out of an existing contact lead (GET /api/leads).
 *
 * The backend has no plan, payment, review, provisioning or audit fields yet. The only trace of a plan is the
 * summary the Contact page places in the editable message (see contactPlanSummary.js). Everything parsed here is
 * therefore customer-provided and unverified: it is labelled SOURCE_LABEL in the UI and is never an input to
 * approval, payment verification or account provisioning. When the summary was edited or is missing, the value
 * is null and the UI shows UNAVAILABLE instead of a guess.
 */

export const UNAVAILABLE = 'غير متاح'
export const SOURCE_LABEL = 'من بيانات الطلب'
export const BACKEND_PENDING_NOTE = 'بانتظار ربط الواجهة الخلفية'

const PLAN_LINE = 'الخطة المطلوبة:'
const TEACHERS_LINE = 'عدد المدرسين المتوقع:'
const PLAN_SEPARATOR = ' — '

/** Independent teacher → TEACHER; every other institution type → the existing CENTER_ADMIN. Nothing new is invented. */
const TEACHER_INSTITUTION = 'مدرس مستقل'
export const ACCOUNT_TYPES = {
  TEACHER: { key: 'TEACHER', label: 'مدرس مستقل' },
  CENTER_ADMIN: { key: 'CENTER_ADMIN', label: 'سنتر / مؤسسة' },
}

/** The only review status the backend writes today. Anything else is shown as its raw value, never relabelled. */
export const REVIEW_STATUS = {
  NEW: { label: 'جديد · لم تتم المراجعة', tone: 'sky' },
}

/** The payment-evidence states the review UI can render. Phase 2 has no payment data, so every lead is UNAVAILABLE. */
export const PAYMENT_STATES = {
  UNAVAILABLE: { key: 'UNAVAILABLE', label: 'لا توجد بيانات دفع', tone: 'ink' },
  PENDING: { key: 'PENDING', label: 'بانتظار مراجعة الدفع', tone: 'amber' },
  VERIFIED: { key: 'VERIFIED', label: 'الدفع مؤكد', tone: 'emerald' },
  REJECTED: { key: 'REJECTED', label: 'الإيصال مرفوض', tone: 'rose' },
}

/** Account provisioning steps, in order. The backend reports none of them yet. */
export const PROVISIONING_STEPS = [
  { key: 'tenant', label: 'إنشاء الـ tenant والفرع' },
  { key: 'account', label: 'إنشاء حساب المالك' },
  { key: 'subscription', label: 'تفعيل الاشتراك' },
]

/** The review timeline. Only the first event has a real source (the lead's createdAt). */
export const AUDIT_STEPS = [
  { key: 'received', label: 'تم استلام الطلب' },
  { key: 'receipt', label: 'رفع إيصال الدفع' },
  { key: 'review', label: 'فتح الطلب للمراجعة' },
  { key: 'payment', label: 'تأكيد الدفع' },
  { key: 'approval', label: 'اعتماد الطلب وإنشاء الحساب' },
]

/**
 * What the admin can do with an application. Approve and reject stay unavailable until the backend exposes them;
 * the server must then restrict both to SUPER_ADMIN (BRANCH_ADMIN also sees this page and must only read).
 */
export const REVIEW_CAPABILITIES = {
  canApprove: false,
  canReject: false,
  reason: `الاعتماد والرفض ${BACKEND_PENDING_NOTE}، وسيقتصران على مدير المنصة من جهة الخادم.`,
}

/**
 * Payment verification (confirm the money arrived / reject the receipt). The review dialog can be opened to read the
 * evidence, but both actions stay unavailable until the backend exposes them, restricted to SUPER_ADMIN.
 */
export const PAYMENT_REVIEW_CAPABILITIES = {
  canConfirm: false,
  canRejectReceipt: false,
  reason: `تأكيد الدفع ورفض الإيصال ${BACKEND_PENDING_NOTE}، وسيقتصران على مدير المنصة من جهة الخادم.`,
}

/** Rejection reasons, keyed by the backend reason codes in BACKEND_REQUIREMENTS.md. OTHER needs a customer message. */
export const REJECT_REASONS = [
  { code: 'AMOUNT_MISMATCH', label: 'الإيصال لا يطابق المبلغ المطلوب', short: 'المبلغ غير مطابق' },
  { code: 'TRANSFER_NOT_RECEIVED', label: 'لم يصل التحويل', short: 'لم يصل التحويل' },
  { code: 'RECEIPT_UNCLEAR', label: 'إيصال غير واضح', short: 'إيصال غير واضح' },
  { code: 'INCOMPLETE_DATA', label: 'بيانات غير مكتملة', short: 'بيانات غير مكتملة' },
  { code: 'OTHER', label: 'أخرى', short: 'أخرى' },
]

export const rejectReasonByCode = (code) => REJECT_REASONS.find((r) => r.code === code) || null

/** Whether a rejection form is complete: a known reason, and a customer message when the reason is OTHER. */
export function rejectFormComplete(code, message) {
  const reason = rejectReasonByCode(code)
  if (!reason) return false
  return reason.code !== 'OTHER' || String(message || '').trim() !== ''
}

const lines = (text) => String(text || '').split('\n').map((l) => l.trim())
const valueAfter = (summaryLines, prefix) => {
  const line = summaryLines.find((l) => l.startsWith(prefix))
  return line == null ? null : line.slice(prefix.length).trim()
}

/** The plan named in a summary line, only when both its name and its price still match the catalogue. */
export function parsePlanLine(value) {
  if (!value) return null
  const at = value.indexOf(PLAN_SEPARATOR)
  if (at === -1) return null
  const name = value.slice(0, at).trim()
  const price = value.slice(at + PLAN_SEPARATOR.length).trim()
  const plan = PLANS.find((p) => p.name === name)
  return plan && planPriceLabel(plan) === price ? plan : null
}

/** A whole positive number of teachers, or null for anything else. */
export function parseTeachersLine(value) {
  if (value == null || !/^\d+$/.test(value)) return null
  const n = Number(value)
  return n > 0 ? n : null
}

/** The account the applicant's institution type suggests, or null when none was given. Never a decision, a hint. */
export function proposedAccountType(institutionType) {
  const type = String(institutionType || '').trim()
  if (!type) return null
  return type === TEACHER_INSTITUTION ? ACCOUNT_TYPES.TEACHER : ACCOUNT_TYPES.CENTER_ADMIN
}

/**
 * The application view of a lead, or null when the message carries no Contact summary header: without that
 * evidence the lead is an ordinary inquiry and is left exactly as it was.
 */
export function applicationFromLead(lead) {
  const message = String(lead?.message || '')
  const headerAt = message.indexOf(SUMMARY_HEADER)
  if (headerAt === -1) return null
  const summaryLines = lines(message.slice(headerAt + SUMMARY_HEADER.length))
  return {
    ref: applicationRef(lead),
    plan: parsePlanLine(valueAfter(summaryLines, PLAN_LINE)),
    expectedTeachers: parseTeachersLine(valueAfter(summaryLines, TEACHERS_LINE)),
    expectedStudents: String(lead.expectedStudents || '').trim() || null,
    accountType: proposedAccountType(lead.institutionType),
    paymentState: PAYMENT_STATES.UNAVAILABLE,
  }
}

/** A lead paired with its application view (null for inquiries), the shape every list/detail component takes. */
export const toEntry = (lead) => ({ lead, application: applicationFromLead(lead) })

export const isApplication = (entry) => entry.application != null

/** Label and tone for a stored review status; unknown values keep their raw text so nothing is relabelled. */
export function reviewStatus(status) {
  if (!status) return null
  return REVIEW_STATUS[status] || { label: String(status), tone: 'ink' }
}

/** Whether the submitted usage fits the plan: 'within', 'over', or null when it cannot be told. */
export function studentsFit(plan, expectedStudents) {
  if (!plan || plan.custom) return null
  const low = rangeLowerBound(expectedStudents)
  if (low == null) return null
  return low > plan.studentLimit ? 'over' : 'within'
}

export function teachersFit(plan, expectedTeachers) {
  if (!plan || plan.custom || expectedTeachers == null) return null
  return teachersOverLimit(plan, expectedTeachers) ? 'over' : 'within'
}

const sameMonth = (iso, now) => {
  const d = new Date(iso)
  return !Number.isNaN(d.getTime()) && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
}

/** Counts derived from the real list only. */
export function countEntries(entries, now = new Date()) {
  return {
    all: entries.length,
    applications: entries.filter(isApplication).length,
    inquiries: entries.filter((e) => !isApplication(e)).length,
    thisMonth: entries.filter((e) => sameMonth(e.lead.createdAt, now)).length,
  }
}

/** The distinct stored statuses, in first-seen order, so the filter offers only values that exist. */
export const statusesPresent = (entries) => [...new Set(entries.map((e) => e.lead.status).filter(Boolean))]

export const TABS = [
  { key: 'all', label: 'الكل' },
  { key: 'applications', label: 'طلبات الاشتراك' },
  { key: 'inquiries', label: 'استفسارات عامة' },
]

export const DEFAULT_FILTERS = { tab: 'all', q: '', plan: '', status: '' }

const matchesQuery = (lead, q) => {
  const needle = q.trim().toLowerCase()
  if (!needle) return true
  return [lead.fullName, lead.email, lead.phone].some((v) => String(v || '').toLowerCase().includes(needle))
}

/** Client-side filtering of the fetched list: tab, free text over name/email/phone, plan key and stored status. */
export function filterEntries(entries, filters) {
  const f = { ...DEFAULT_FILTERS, ...filters }
  return entries.filter((entry) => {
    if (f.tab === 'applications' && !isApplication(entry)) return false
    if (f.tab === 'inquiries' && isApplication(entry)) return false
    if (f.plan && (!entry.application || entry.application.plan?.key !== planByKey(f.plan)?.key)) return false
    if (f.status && entry.lead.status !== f.status) return false
    return matchesQuery(entry.lead, f.q)
  })
}

/** "#142": the lead's real id, the only reference that exists today. */
export const applicationRef = (lead) => `#${lead.id}`
