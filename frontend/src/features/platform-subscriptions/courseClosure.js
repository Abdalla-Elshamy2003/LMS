// Extension kept so Node's test runner can load this file as well as Vite.

/**
 * Closing a course and refunding recent students (design 20). Pure helpers only. There is no closure, preview or
 * refund endpoint yet, so both capabilities are off: the dialog explains the agreed rule and shows the server's
 * preview when one exists, and never computes a refund, a count or a balance itself.
 */
export const COURSE_CLOSURE_CAPABILITIES = {
  canPreview: false,
  canClose: false,
  reason: 'إغلاق الكورس ورد الفلوس محتاج دعم الخادم أولاً — بانتظار ربط الواجهة الخلفية',
}

/** The agreed rule in one line: refunds go to students who subscribed within the last month before closure. */
export const REFUND_WINDOW_LABEL = 'الطلاب اللي اشتركوا خلال آخر شهر قبل الإغلاق'

/** How each enrolled student is shown in the preview, from the server's `eligibility` only. */
export const REFUND_ELIGIBILITY = {
  ELIGIBLE: { label: 'هيترد له', tone: 'amber' },
  OUTSIDE_WINDOW: { label: 'خارج المدة', tone: 'ink' },
}
export const refundEligibility = (key) => REFUND_ELIGIBILITY[key] || null

/** Decisions still open with the backend; listed in the dialog so the preview is never read as final policy. */
export const CLOSURE_OPEN_QUESTIONS = [
  '«آخر شهر»: 30 يوم ولا شهر ميلادي من تاريخ الإغلاق؟',
  'الخصم من المدرس: المبلغ كله ولا نصيبه التعاقدي بس؟',
  'لو الرصيد مش مكفّي للخصم؟',
  'الطلاب الأقدم من المدة يفضلوا شايفين المحتوى بعد الإغلاق؟',
  'الاسترداد والقيد المحاسبي لازم يتموا في عملية واحدة.',
]

const count = (n) => (Number.isInteger(n) && n >= 0 ? n : null)
const amount = (n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null)

/**
 * The server's closure preview for one course, or null until it exists. Every count and amount is taken as sent;
 * a malformed figure becomes null and reads "غير متاح", never zero.
 */
export function closurePreview(preview) {
  if (!preview) return null
  return {
    windowStart: preview.windowStart || null,
    eligibleCount: count(preview.eligibleCount),
    totalCount: count(preview.totalCount),
    refundTotal: amount(preview.refundTotal),
    balanceDeduction: amount(preview.balanceDeduction),
    students: Array.isArray(preview.students) ? preview.students : null,
  }
}
