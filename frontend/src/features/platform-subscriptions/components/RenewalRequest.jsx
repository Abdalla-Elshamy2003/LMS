import { Fragment, useState } from 'react'
import { AlertTriangle, CheckCircle2, ChevronLeft, Info, Send, Smartphone } from 'lucide-react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { Field } from '../../../components/ui'
import { Notice, PendingButton } from '../../_shared'
import { BONUS_DAYS, fmtPlanMoney } from '../plans'
import { PAYMENT_METHODS } from '../billing'
import { latestRenewalState } from '../subscription'
import { claimBody, claimProblems } from '../paymentForm'
import { UNAVAILABLE } from '../applications'
import { StatusChip, Unavailable } from './ApplicationPrimitives'
import { InvoiceLines } from './RenewalInfo'
import InstapayAccount from './InstapayAccount'

const STEPS = ['راجع الفاتورة', 'حوّل المبلغ', 'ابعت رقم العملية', 'فريق دروس يراجع']

/** The four renewal steps as numbered stops joined by chevrons; the current one is in brand ink. */
function Stepper({ current }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-3" aria-label="خطوات التجديد">
      {STEPS.map((s, i) => {
        const on = i <= current
        return (
          <Fragment key={s}>
            <li className="flex items-center gap-2" aria-current={i === current ? 'step' : undefined}>
              <span className={`grid h-8 w-8 place-items-center rounded-full font-display text-sm font-bold ${on ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-500'}`}>{i + 1}</span>
              <span className={`text-sm font-bold ${on ? 'text-ink-900' : 'text-ink-500'}`}>{s}</span>
            </li>
            {i < STEPS.length - 1 && <ChevronLeft size={16} className="text-ink-300" aria-hidden="true" />}
          </Fragment>
        )
      })}
    </ol>
  )
}

/** The latest payment as the server reports it: pending review, confirmed or refused (with its reason). */
function LatestRequest({ invoices }) {
  const latest = latestRenewalState(invoices)
  if (!latest) return <p className="text-sm"><Unavailable /></p>
  if (!latest.invoice) return <p className="text-sm text-ink-600">لسه مفيش دفعات.</p>
  const { invoice, state } = latest
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {invoice.number && <bdi dir="ltr" className="font-mono text-xs text-ink-600">{invoice.number}</bdi>}
        {state ? <StatusChip tone={state.tone}>{state.label}</StatusChip> : <Unavailable />}
      </div>
      {invoice.paymentState === 'REJECTED' && (
        <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> سبب الرفض: {invoice.rejectionReason || UNAVAILABLE}
        </p>
      )}
    </div>
  )
}

/** What the owner says they transferred. The server checks it against the invoice, and an administrator against the statement. */
function ClaimForm({ total, onSent }) {
  const [form, setForm] = useState({ amount: String(total), reference: '', method: 'INSTAPAY' })
  const [problems, setProblems] = useState({})
  const send = useAction((body) => api.post('/me/platform-subscription/renewals', body), { onSuccess: onSent })
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setProblems((p) => ({ ...p, [key]: '' })) }
  const submit = (e) => {
    e.preventDefault()
    const found = claimProblems(form, total)
    setProblems(found)
    if (!Object.keys(found).length) send.run(claimBody(form))
  }
  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="رقم العملية" required error={problems.reference} hint="هتلاقيه في تفاصيل التحويل.">
          {(p) => <input {...p} dir="ltr" className="input" maxLength={120} autoComplete="off" value={form.reference} onChange={set('reference')} />}
        </Field>
        <Field label="المبلغ اللي حوّلته (ج.م)" required error={problems.amount}>
          {(p) => <input {...p} dir="ltr" type="number" min="0" step="0.01" inputMode="decimal" className="input" value={form.amount} onChange={set('amount')} />}
        </Field>
        <Field label="طريقة التحويل">
          {(p) => <select {...p} className="input" value={form.method} onChange={set('method')}>{Object.entries(PAYMENT_METHODS).map(([v, m]) => <option key={v} value={v}>{m.label}</option>)}</select>}
        </Field>
      </div>
      <Notice tone="danger">{send.error}</Notice>
      <PendingButton pending={send.pending} icon={Send}>ابعت للمراجعة</PendingButton>
    </form>
  )
}

/**
 * The renewal page body (design 15): the steps, the InstaPay instructions and the form beside the invoice. While a
 * payment waits for review there is nothing to send, so the form gives way to what happens next. Sending never extends
 * the subscription: an administrator confirming the money does.
 */
export default function RenewalRequest({ upcoming, invoices = null, onSent }) {
  const pending = latestRenewalState(invoices)?.invoice?.paymentState === 'PENDING_REVIEW'
  return (
    <div className="space-y-5">
      <div className="card p-4 sm:p-5"><Stepper current={pending ? 3 : 2} /></div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          {pending ? (
            <section className="card p-5 sm:p-6" role="status">
              <h3 className="section-title flex items-center gap-2"><CheckCircle2 size={18} className="text-emerald-600" aria-hidden="true" /> بيانات التحويل وصلتنا</h3>
              <p className="mt-3 text-sm leading-7 text-ink-700">فريق دروس هيطابق التحويل مع كشف الحساب، وأول ما يتأكد اشتراكك هيتجدد وهيوصلك إشعار. مش محتاج تبعت حاجة تاني.</p>
            </section>
          ) : (
            <>
              <section className="card p-5 sm:p-6" aria-labelledby="renewal-instapay-title">
                <h3 id="renewal-instapay-title" className="section-title flex items-center gap-2"><Smartphone size={18} className="text-grape-600" aria-hidden="true" /> حوّل المبلغ</h3>
                <p className="mt-3 text-sm leading-7 text-ink-700">حوّل <b><bdi>{fmtPlanMoney(upcoming.total)}</bdi></b> على حساب دروس على <bdi>InstaPay</bdi>:</p>
                <InstapayAccount className="mt-2" />
              </section>
              <section className="card p-5 sm:p-6" aria-labelledby="renewal-payment-title">
                <h3 id="renewal-payment-title" className="section-title">ابعت بيانات التحويل</h3>
                <ClaimForm key={upcoming.total} total={upcoming.total} onSent={onSent} />
              </section>
            </>
          )}
        </div>
        <aside className="min-w-0 space-y-5">
          <section className="card p-5 sm:p-6" aria-labelledby="renewal-summary-title">
            <h3 id="renewal-summary-title" className="section-title">الفاتورة</h3>
            <div className="mt-2"><InvoiceLines upcoming={upcoming} /></div>
            <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-ink-600"><Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> الـ {BONUS_DAYS} يوم الهدية مع أول دفعة مؤكدة بس، ومش بتتضاف في التجديد.</p>
          </section>
          <section className="card p-5 sm:p-6">
            <h3 className="mb-3 text-sm font-bold text-ink-700">آخر دفعة</h3>
            <LatestRequest invoices={invoices} />
          </section>
        </aside>
      </div>
    </div>
  )
}
