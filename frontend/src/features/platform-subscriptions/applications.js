// Extension kept so Node's test runner can load this file as well as Vite.
/**
 * Words and tones for a platform subscription application as the server states it. A code the server adds later is
 * shown as it came rather than relabelled, and no state here is ever worked out from another.
 */

export const UNAVAILABLE = 'غير متاح'

const known = (map) => (code) => map[code] || { label: code || UNAVAILABLE, tone: 'neutral' }

export const APPLICATION_STATUS = {
  SUBMITTED: { label: 'تم التقديم', tone: 'brand' },
  PAYMENT_CONFIRMED: { label: 'الدفع اتأكد', tone: 'warning' },
  APPROVED: { label: 'اتقبل', tone: 'success' },
  REJECTED: { label: 'اترفض', tone: 'danger' },
}
export const applicationStatus = known(APPLICATION_STATUS)

/** The stored invoice state. UNPAID says nothing about whether money has reached Droos. */
export const invoiceStatus = known({ UNPAID: { label: 'لسه ما اتأكدش دفعها', tone: 'neutral' }, PAID: { label: 'مدفوعة', tone: 'success' } })

/** Whether money for the invoice was verified, kept apart from the decision on the application. */
export const financialStatus = known({
  NOT_TRACKED: { label: 'غير متاحة للتتبع', tone: 'neutral', note: 'حالة التحقق المالي غير متاحة للتتبع هنا.' },
  NOT_CONFIRMED: { label: 'لا يوجد مبلغ مؤكد', tone: 'warning', note: 'لا يوجد مبلغ مؤكد مخصص للفاتورة حتى الآن.' },
  PARTIALLY_CONFIRMED: { label: 'دفع جزئي', tone: 'warning', note: 'جزء بس من مبلغ الفاتورة مؤكد.' },
  FULLY_CONFIRMED: { label: 'اكتمل المبلغ', tone: 'success', note: 'اكتمل المبلغ المخصص للفاتورة. قرار الطلب منفصل.' },
  NO_PAYMENT_REQUIRED: { label: 'لا يوجد مبلغ مطلوب', tone: 'neutral', note: 'لا يوجد مبلغ مطلوب لهذه الفاتورة.' },
})

export const EVENT_LABELS = {
  APPLICATION_SUBMITTED: 'تم استلام الطلب',
  PAYMENT_CONFIRMED: 'اتأكد وصول الدفع',
  APPLICATION_APPROVED: 'الطلب اتقبل والحساب اتفتح',
  APPLICATION_REJECTED: 'الطلب اترفض',
}

/** What the server will still accept for an application in this state: money first, then the account. */
export const canConfirmPayment = (status) => status === 'SUBMITTED'
export const canApprove = (status) => status === 'PAYMENT_CONFIRMED'
export const canReject = (status) => status === 'SUBMITTED' || status === 'PAYMENT_CONFIRMED'

/** The new owner's sign-in, checked as the server checks it. A teacher also gets a page address; a center has none. */
export function accountProblems({ username, password, slug }, accountType) {
  const problems = {}
  if (!/^[a-z0-9][a-z0-9._-]{2,49}$/i.test(String(username || '').trim())) problems.username = '٣ حروف أو أكتر: إنجليزي وأرقام ونقطة وشرطة بس.'
  const p = String(password || '')
  if (p.length < 10 || p.length > 72 || !/\p{L}/u.test(p) || !/\d/.test(p)) problems.password = '١٠ أحرف على الأقل، فيها حروف وأرقام.'
  if (accountType === 'TEACHER' && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(String(slug || '').trim())) problems.slug = 'حروف إنجليزي صغيرة وأرقام وشرطة، زي mr-ahmed.'
  return problems
}

/** Rejection reasons, keyed by the backend reason codes. OTHER needs a customer message. */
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
export const FIRST_PAGE = { q: '', accountType: '', status: '', cursors: [null] }
export const withFilter = (view, patch) => ({ ...view, ...patch, cursors: [null] })
export const nextPage = (view, cursor) => (cursor ? { ...view, cursors: [...view.cursors, cursor] } : view)
export const previousPage = (view) => (view.cursors.length > 1 ? { ...view, cursors: view.cursors.slice(0, -1) } : view)

/** The server searches from 2 to 100 characters; anything shorter is not sent. */
export const SEARCH_MIN = 2
export const SEARCH_MAX = 100

export function listParams({ q, accountType, status, cursors }) {
  const search = q.trim().slice(0, SEARCH_MAX)
  const params = {}
  if (search.length >= SEARCH_MIN) params.q = search
  if (accountType) params.accountType = accountType
  if (status) params.status = status
  if (cursors.at(-1)) params.cursor = cursors.at(-1)
  return params
}

/** Wording for a failed admin read. A refusal is about who may see applications, not about the application. */
export function adminReadError(status) {
  if (status === 403) return 'حسابك مش مسموح له بطلبات المنصة. الدخول لمدير المنصة المخوّل بس.'
  if (status === 404) return 'الطلب غير موجود.'
  if (status === 503) return 'بيانات الطلب غير متاحة حالياً. حاول مرة أخرى.'
  return 'تعذّر تحميل البيانات. حاول مرة أخرى.'
}
