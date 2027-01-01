import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Search } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Section, Tag } from '../../components/ui'
import PaymentIcon from '../../components/payments/PaymentIcon'
import { Ltr, Notice, PendingButton, useConfirm } from '../_shared'
import { invoiceState, money } from './invoices'

const CONFIRMABLE = ['UNPAID', 'AWAITING_REVIEW']

/**
 * A student who sent the transfer screenshot on WhatsApp quotes the invoice number (DR-…): look it up here, check the
 * amount against the transfer, and confirm — the subscription starts exactly as with an approved receipt.
 */
export default function ConfirmByNumber({ onChanged, refresh = 0 }) {
  const [number, setNumber] = useState(''), [reference, setReference] = useState('')
  const [invoice, setInvoice] = useState(null)
  const [done, setDone] = useState('')
  const [ask, dialog] = useConfirm()

  const find = useAction((n) => api.get('/admin/invoices/lookup', { params: { number: n } }), { onSuccess: setInvoice })
  const confirm = useAction((id, ref) => api.post(`/admin/invoices/${id}/confirm`, { reference: ref }), {
    onSuccess: (data) => {
      setInvoice(data); setReference('')
      setDone(`فاتورة ${data.number} اتأكدت واشتراك ${data.studentName} اشتغل.`)
      onChanged()
    },
  })

  // A payment approved or rejected in the table below may be this very invoice: look it up again so the card
  // never offers to confirm what was already settled.
  const shown = useRef(null)
  shown.current = invoice?.number
  useEffect(() => {
    if (!refresh || !shown.current) return
    api.get('/admin/invoices/lookup', { params: { number: shown.current } }).then((r) => setInvoice(r.data))
      // Without a fresh answer the card could offer to confirm a settled invoice: clear it, and it can be looked up again.
      .catch(() => setInvoice(null))
  }, [refresh])

  const submitFind = (e) => {
    e.preventDefault()
    if (!number.trim()) return
    setDone(''); setInvoice(null); confirm.clearError()
    find.run(number.trim())
  }
  const submitConfirm = (e) => {
    e.preventDefault()
    ask({ title: `تأكيد دفع ${invoice.studentName}؟`, text: `المبلغ ${money(invoice.total)}، واشتراكه هيبدأ على طول.`, label: 'أكّد الدفع', tone: 'brand',
      onConfirm: () => confirm.run(invoice.id, reference.trim()) })
  }

  const state = invoice && invoiceState(invoice.status)
  const canConfirm = invoice && !invoice.gateway && CONFIRMABLE.includes(invoice.status)

  return (
    <Section title="تأكيد دفع برقم الفاتورة"
      description="الطالب اللي بعت سكرين التحويل على الواتساب بيبعت معاه رقم الفاتورة. دوّر بيه، طابق المبلغ مع التحويل، وأكّد.">
      {dialog}
      <form onSubmit={submitFind} className="flex flex-wrap items-end gap-3">
        <Field label="رقم الفاتورة" className="w-full max-w-xs">
          {(p) => <input {...p} dir="ltr" className="input font-mono" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="DR-XXXXXXX" />}
        </Field>
        <PendingButton pending={find.pending} icon={Search} className="btn-soft">دوّر</PendingButton>
      </form>

      <Notice tone="danger" className="mt-4">{find.error || confirm.error}</Notice>
      <Notice tone="success" className="mt-4">{done}</Notice>

      {invoice && (
        <div className="mt-5 flex flex-wrap items-start gap-4 border-t border-ink-200 pt-5">
          <PaymentIcon code={invoice.method} size={44} />
          <div className="min-w-0 flex-1 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <Ltr className="font-mono font-semibold text-ink-900">{invoice.number}</Ltr>
              <Tag tone={state.tag}>{state.label}</Tag>
            </p>
            <p className="mt-1.5 text-ink-800">
              {invoice.studentName}{invoice.studentCode && <> (<Ltr>{invoice.studentCode}</Ltr>)</>} · {invoice.teacher}
            </p>
            <p className="mt-0.5 text-ink-600">{invoice.description}</p>
            <p className="mt-1.5 text-ink-800">
              المطلوب: <Ltr className="font-bold text-ink-900">{money(invoice.total)}</Ltr> بـ{invoice.methodName}
              {Number(invoice.feeAmount) > 0 && <> (شامل رسوم <Ltr>{money(invoice.feeAmount)}</Ltr>)</>}
            </p>
            {invoice.gateway && <p className="mt-1.5 font-semibold text-ink-600">فاتورة فوري: بتتأكد لوحدها من بوابة الدفع.</p>}
          </div>
          {canConfirm && (
            <form onSubmit={submitConfirm} className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
              <Field label="رقم العملية (اختياري)" className="w-full sm:w-44">
                {(p) => <input {...p} dir="ltr" className="input" value={reference} onChange={(e) => setReference(e.target.value)} />}
              </Field>
              <PendingButton pending={confirm.pending} icon={CheckCircle2}>أكّد الدفع</PendingButton>
            </form>
          )}
        </div>
      )}
    </Section>
  )
}
