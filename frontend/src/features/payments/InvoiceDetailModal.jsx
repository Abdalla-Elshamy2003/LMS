import { useState } from 'react'
import { HandCoins, Receipt } from 'lucide-react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { Field, Modal, Resource, SkeletonList, Tag } from '../../components/ui'
import { fmtDate, fmtNum } from '../../lib/format'
import { Money, Notice, PendingButton, StatusTag } from '../_shared'
import { paymentProblem } from './invoiceDraft'

const METHODS = [['CASH', 'كاش'], ['TRANSFER', 'تحويل بنكي'], ['WALLET', 'محفظة أو إنستاباي'], ['CARD', 'كارت']]
const METHOD_LABEL = Object.fromEntries(METHODS)
const INSTALLMENT = { PAID: ['اتدفع', 'success'], OVERDUE: ['متأخر', 'danger'], PENDING: ['مستني', 'warning'] }

/** One invoice: its installments and payments so far, and taking a new payment on it. */
export default function InvoiceDetailModal({ invoice, onClose, onPaid }) {
  const detail = useResource(`/payments/invoices/${invoice.id}`)
  return (
    <Modal open onClose={onClose} title={`فاتورة ${invoice.studentName}`} description={invoice.title} icon={Receipt} wide>
      <Resource resource={detail} skeleton={<SkeletonList rows={3} className="h-14" />}>
        {(d) => <Detail detail={d} onPaid={async (amount) => { await detail.reload(); onPaid(amount) }} />}
      </Resource>
    </Modal>
  )
}

function Detail({ detail: { invoice, installments, payments }, onPaid }) {
  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
        <div><dt className="text-ink-600">الإجمالي</dt><dd><Money value={invoice.totalAmount - (invoice.discount || 0)} className="font-bold text-ink-900" /></dd></div>
        <div><dt className="text-ink-600">المدفوع</dt><dd><Money value={invoice.paidAmount} className="font-bold text-emerald-800" /></dd></div>
        <div><dt className="text-ink-600">المتبقي</dt><dd><Money value={invoice.remaining} className="font-bold text-rose-700" /></dd></div>
        <div><dt className="text-ink-600">الحالة</dt><dd><StatusTag kind="invoice" value={invoice.status} /></dd></div>
      </dl>
      {Number(invoice.remaining) > 0 && <PaymentForm key={invoice.paidAmount} invoice={invoice} installments={installments} onPaid={onPaid} />}
      {installments.length > 0 && (
        <section>
          <h3 className="mb-2 font-display font-bold text-ink-900">الأقساط</h3>
          <ul className="divide-y divide-ink-100 text-sm">
            {installments.map((i) => {
              const [label, tone] = INSTALLMENT[i.status] || [i.status, 'neutral']
              return <li key={i.id} className="flex flex-wrap items-center gap-3 py-2"><span>قسط {fmtNum(i.seq)}</span><Money value={i.amount} className="font-semibold" /><span className="text-ink-600">{fmtDate(i.dueDate)}</span><Tag tone={tone} className="ms-auto">{label}</Tag></li>
            })}
          </ul>
        </section>
      )}
      <section>
        <h3 className="mb-2 font-display font-bold text-ink-900">الدفعات</h3>
        {payments.length === 0 ? <p className="text-sm text-ink-600">لسه مفيش دفعات على الفاتورة دي.</p> : (
          <ul className="divide-y divide-ink-100 text-sm">
            {payments.map((p) => <li key={p.id} className="flex flex-wrap gap-3 py-2"><Money value={p.amount} className="font-semibold" /><span>{METHOD_LABEL[p.method] || p.method}</span>{p.reference && <bdi dir="ltr" className="text-ink-600">{p.reference}</bdi>}<span className="ms-auto text-ink-600">{fmtDate(p.paidAt)}</span></li>)}
          </ul>
        )}
      </section>
    </div>
  )
}

function PaymentForm({ invoice, installments, onPaid }) {
  const open = installments.filter((i) => i.status !== 'PAID')
  const suggested = open[0] ? Math.min(open[0].amount, invoice.remaining) : invoice.remaining
  const [form, setForm] = useState({ installmentId: open[0] ? String(open[0].id) : '', amount: String(suggested), method: 'CASH', reference: '' })
  const [problem, setProblem] = useState('')
  const pay = useAction((body) => api.post('/payments/record', body), { onSuccess: (_res, body) => onPaid(body.amount) })
  const change = (patch) => { setForm((f) => ({ ...f, ...patch })); setProblem('') }
  const pick = (id) => { const i = open.find((x) => String(x.id) === id); change({ installmentId: id, ...(i ? { amount: String(Math.min(i.amount, invoice.remaining)) } : {}) }) }
  const submit = (e) => {
    e.preventDefault()
    const found = paymentProblem(form.amount, invoice.remaining, open.find((x) => String(x.id) === form.installmentId))
    if (found) { setProblem(found); return }
    pay.run({ invoiceId: invoice.id, installmentId: form.installmentId ? Number(form.installmentId) : null, amount: Number(form.amount), method: form.method, reference: form.reference.trim() || null })
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-2xl bg-brand-50 p-4">
      <h3 className="font-display font-bold text-ink-900">تسجيل دفعة</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {open.length > 0 && (
          <Field label="عن قسط">
            {(p) => (
              <select {...p} className="input" value={form.installmentId} onChange={(e) => pick(e.target.value)}>
                {open.map((i) => <option key={i.id} value={i.id}>قسط {fmtNum(i.seq)} — {fmtNum(Number(i.amount))} ج.م</option>)}
                <option value="">من غير قسط محدد (بيتخصم بالترتيب)</option>
              </select>
            )}
          </Field>
        )}
        <Field label="المبلغ (ج.م)" required error={problem}>
          {(p) => <input {...p} type="number" min="0" step="any" inputMode="decimal" dir="ltr" className="input" value={form.amount} onChange={(e) => change({ amount: e.target.value })} />}
        </Field>
        <Field label="طريقة الدفع">
          {(p) => <select {...p} className="input" value={form.method} onChange={(e) => change({ method: e.target.value })}>{METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
        </Field>
        <Field label="رقم العملية (اختياري)">
          {(p) => <input {...p} dir="ltr" maxLength={120} className="input" value={form.reference} onChange={(e) => change({ reference: e.target.value })} />}
        </Field>
      </div>
      <Notice tone="danger">{pay.error}</Notice>
      <PendingButton pending={pay.pending} icon={HandCoins}>سجّل الدفعة</PendingButton>
    </form>
  )
}
