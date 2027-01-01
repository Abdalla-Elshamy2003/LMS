// The new-invoice form's rules (they mirror PaymentService) and the split of a total into monthly installments.

const MAX_INSTALLMENTS = 24
const cents = (n) => Math.round(Number(n) * 100)
const positive = (v) => String(v ?? '').trim() !== '' && Number.isFinite(Number(v)) && cents(v) > 0

/** What the student owes after the discount, in pounds; null until the numbers make sense. */
export function owed({ total, discount }) {
  if (!positive(total)) return null
  const off = String(discount ?? '').trim() === '' ? 0 : Number(discount)
  if (!Number.isFinite(off) || off < 0 || cents(off) >= cents(total)) return null
  return (cents(total) - cents(off)) / 100
}

/** The same day next months; a month without that day uses its last one. */
export function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0))
  return new Date(Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), Math.min(d, last.getUTCDate()))).toISOString().slice(0, 10)
}

/** `count` monthly installments from `first` that add up to exactly `amount`; the last one takes the piastres left over. */
export function split(amount, count, first) {
  const all = cents(amount), each = Math.floor(all / count / 100) * 100 || Math.floor(all / count)
  return Array.from({ length: count }, (_, i) => ({
    amount: String((i === count - 1 ? all - each * (count - 1) : each) / 100), dueDate: addMonths(first, i),
  }))
}

/** Field errors by name; an empty object means the invoice can be sent. */
export function invoiceProblems(form) {
  const errors = {}
  if (!form.student) errors.student = 'اختار الطالب'
  if (!form.title.trim() && !form.courseId) errors.title = 'اكتب البيان أو اختار كورس'
  if (!positive(form.total)) errors.total = 'اكتب إجمالي أكبر من صفر'
  else if (owed(form) === null) errors.discount = 'الخصم لازم يكون أقل من الإجمالي'
  if (form.plan === 'installments') {
    const rows = form.installments
    const due = owed(form)
    if (rows.length === 0 || rows.length > MAX_INSTALLMENTS) errors.installments = 'قسّم المبلغ على قسط واحد على الأقل'
    else if (rows.some((r) => !positive(r.amount))) errors.installments = 'كل قسط لازم يكون أكبر من صفر'
    else if (rows.some((r) => !r.dueDate)) errors.installments = 'اختار ميعاد كل قسط'
    else if (due !== null && rows.reduce((a, r) => a + cents(r.amount), 0) !== cents(due)) errors.installments = `مجموع الأقساط لازم يساوي ${due} ج.م`
  }
  return errors
}

export const invoiceBody = (form) => ({
  studentId: form.student.id, courseId: form.courseId ? Number(form.courseId) : null, title: form.title.trim() || null,
  totalAmount: Number(form.total), discount: Number(form.discount) || 0, dueDate: form.plan === 'installments' ? null : form.dueDate || null,
  installments: form.plan === 'installments' ? form.installments.map((r) => ({ amount: Number(r.amount), dueDate: r.dueDate })) : [],
})

/** What is wrong with a payment of `amount` on an invoice (and on one installment of it), or ''. */
export function paymentProblem(amount, remaining, installment) {
  if (!positive(amount)) return 'اكتب مبلغ أكبر من صفر'
  if (cents(amount) > cents(remaining)) return `المبلغ أكبر من المتبقي (${Number(remaining)} ج.م)`
  if (installment && cents(amount) < Math.min(cents(installment.amount), cents(remaining))) return `المبلغ أقل من القسط (${Number(installment.amount)} ج.م)`
  return ''
}
