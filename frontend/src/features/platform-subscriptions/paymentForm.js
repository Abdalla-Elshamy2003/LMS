/**
 * What is typed about a money transfer, checked as the server checks it: an administrator's word that the money
 * arrived (`confirm*`) and an owner's word that they sent it (`claim*`). The server decides either way.
 */

const AMOUNT = /^\d+(\.\d{1,2})?$/
const DAY_MS = 24 * 60 * 60 * 1000

/** The calendar day in Cairo, which is the day the server compares a transfer date with. */
export const cairoToday = (now = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(now)

const amountProblem = (amount, required) => {
  const text = String(amount ?? '').trim()
  if (!AMOUNT.test(text) || Number(text) <= 0) return 'اكتب المبلغ بالأرقام، أكبر من صفر.'
  return required != null && Number(text) < required ? `المبلغ أقل من المطلوب (${required} ج.م).` : ''
}
const referenceProblem = (reference) => (String(reference || '').trim().length < 4 ? 'انسخ رقم العملية زي ما هو في كشف الحساب.' : '')
const only = (problems) => Object.fromEntries(Object.entries(problems).filter(([, v]) => v))

export const emptyConfirm = ({ amount, reference, method } = {}) => ({
  receivedAmount: amount == null ? '' : String(amount), reference: reference || '', receivedOn: cairoToday(), method: method || 'INSTAPAY', notes: '', verified: false,
})

function dayProblem(day, now) {
  const today = cairoToday(now)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) return 'اختار تاريخ التحويل.'
  if (day > today) return 'تاريخ التحويل لسه ماجاش.'
  return Date.parse(today) - Date.parse(day) > 365 * DAY_MS ? 'تاريخ التحويل قديم. راجعه تاني.' : ''
}

export const confirmProblems = (form, required = null, now = Date.now()) => only({
  receivedAmount: amountProblem(form.receivedAmount, required),
  reference: referenceProblem(form.reference),
  receivedOn: dayProblem(form.receivedOn, now),
  verified: form.verified ? '' : 'أكّد إنك راجعت وصول المبلغ بنفسك.',
})
export const confirmBody = (form) => ({
  receivedAmount: Number(form.receivedAmount), reference: form.reference.trim(), receivedOn: form.receivedOn, method: form.method,
  verifiedByAdmin: form.verified === true, notes: form.notes.trim() || null,
})

export const claimProblems = (form, required = null) => only({ amount: amountProblem(form.amount, required), reference: referenceProblem(form.reference) })
export const claimBody = (form) => ({ amount: Number(form.amount), reference: form.reference.trim(), method: form.method })

/** A transfer already made by Droos to an owner: no amount to compare, no acknowledgement. */
export const transferProblems = (form, now = Date.now()) => only({ reference: referenceProblem(form.reference), transferredOn: dayProblem(form.transferredOn, now) })
