// Extension kept so Node's test runner can load this file as well as Vite.
/**
 * Words and tones for a platform subscription application as the server states it. A code the server adds later is
 * shown as it came rather than relabelled, and no state here is ever worked out from another.
 */

export const UNAVAILABLE = 'غير متاح'
export const BACKEND_PENDING_NOTE = 'بانتظار ربط الواجهة الخلفية'

const known = (map) => (code) => map[code] || { label: code || UNAVAILABLE, tone: 'neutral' }

export const applicationStatus = known({ SUBMITTED: { label: 'تم التقديم', tone: 'brand' } })

/** The stored invoice state. UNPAID says nothing about whether money has reached Droos. */
export const invoiceStatus = known({ UNPAID: { label: 'غير مسددة على النظام', tone: 'neutral' } })

/** Whether money for the invoice was verified, kept apart from the decision on the application. */
export const financialStatus = known({
  NOT_TRACKED: { label: 'غير متاحة للتتبع', tone: 'neutral', note: 'حالة التحقق المالي غير متاحة للتتبع هنا.' },
  NOT_CONFIRMED: { label: 'لا يوجد مبلغ مؤكد', tone: 'warning', note: 'لا يوجد مبلغ مؤكد مخصص للفاتورة حتى الآن.' },
  PARTIALLY_CONFIRMED: { label: 'دفع جزئي', tone: 'warning', note: 'جزء بس من مبلغ الفاتورة مؤكد.' },
  FULLY_CONFIRMED: { label: 'اكتمل المبلغ', tone: 'success', note: 'اكتمل المبلغ المخصص للفاتورة. قرار الطلب منفصل.' },
  NO_PAYMENT_REQUIRED: { label: 'لا يوجد مبلغ مطلوب', tone: 'neutral', note: 'لا يوجد مبلغ مطلوب لهذه الفاتورة.' },
})

export const EVENT_LABELS = { APPLICATION_SUBMITTED: 'تم استلام الطلب' }

/** Account provisioning steps, in order. The backend reports none of them yet. */
export const PROVISIONING_STEPS = [
  { key: 'tenant', label: 'إنشاء الـ tenant والفرع' },
  { key: 'account', label: 'إنشاء حساب المالك' },
  { key: 'subscription', label: 'تفعيل الاشتراك' },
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

/**
 * Where the admin list stands: its filters and the cursors walked so far (the first page has none). A cursor only
 * fits the filters it was issued for, so changing a filter always starts again from the first page.
 */
export const FIRST_PAGE = { q: '', accountType: '', cursors: [null] }
export const withFilter = (view, patch) => ({ ...view, ...patch, cursors: [null] })
export const nextPage = (view, cursor) => (cursor ? { ...view, cursors: [...view.cursors, cursor] } : view)
export const previousPage = (view) => (view.cursors.length > 1 ? { ...view, cursors: view.cursors.slice(0, -1) } : view)

/** The server searches from 2 to 100 characters; anything shorter is not sent. */
export const SEARCH_MIN = 2
export const SEARCH_MAX = 100

export function listParams({ q, accountType, cursors }) {
  const search = q.trim().slice(0, SEARCH_MAX)
  const params = {}
  if (search.length >= SEARCH_MIN) params.q = search
  if (accountType) params.accountType = accountType
  if (cursors.at(-1)) params.cursor = cursors.at(-1)
  return params
}

/** Wording for a failed admin read. A refusal is about who may see applications, not about the application. */
export function adminReadError(status) {
  if (status === 403) return 'حسابك أو إعداد الخادم مش مسموح له بطلبات المنصة. الدخول لمدير المنصة المخوّل بس.'
  if (status === 404) return 'الطلب غير موجود.'
  if (status === 503) return 'بيانات الطلب غير متاحة حالياً. حاول مرة أخرى.'
  return 'تعذّر تحميل البيانات. حاول مرة أخرى.'
}
