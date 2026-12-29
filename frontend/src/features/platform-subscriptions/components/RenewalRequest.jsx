import { Fragment } from 'react'
import { AlertTriangle, ChevronLeft, Info, Lock, Send, Smartphone } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { BONUS_DAYS, fmtPlanMoney, planByKey } from '../plans'
import { INVOICE_STATES, SUBSCRIPTION_CAPABILITIES, billingPeriod, latestRenewalState, nextInvoiceEstimate } from '../subscription'
import { RECEIPT_RULES_LABEL } from '../receipt'
import { UNAVAILABLE } from '../applications'
import { LockedInput, StatusChip, Unavailable } from './ApplicationPrimitives'
import ReceiptUploadField from './ReceiptUploadField'
import InstapayAccount from './InstapayAccount'

const STEPS = ['مراجعة الفاتورة', 'الدفع عبر InstaPay', 'رفع الإيصال', 'مراجعة فريق دروس']
const date = (iso) => (iso ? fmtDate(iso) : null)
const money = (n) => (n == null ? null : fmtPlanMoney(n))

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

/** A summary line: label on one side, the server's value (or "غير متاح") on the other. */
function Row({ label, value, strong = false }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2 ${strong ? 'border-t border-ink-200 pt-3' : ''}`}>
      <span className={strong ? 'font-display text-lg font-bold text-ink-900' : 'text-sm text-ink-600'}>{label}</span>
      <span className={strong ? 'font-display text-lg font-extrabold text-brand-700' : 'text-sm font-bold text-ink-900'}>
        {value == null || value === '' ? <Unavailable /> : value}
      </span>
    </div>
  )
}

/** The latest renewal payment as the server reports it: pending review, confirmed or rejected (with its reason). */
function LatestRequest({ invoices, loadError }) {
  if (loadError) {
    return <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800">{loadError}</p>
  }
  const latest = latestRenewalState(invoices)
  if (!latest) return <p className="text-sm">حالة آخر طلب دفع: <Unavailable /></p>
  if (!latest.invoice) return <p className="text-sm text-ink-500">لا يوجد طلب دفع سابق.</p>
  const { invoice, state } = latest
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span>آخر طلب دفع{invoice.number && <> <span dir="ltr" className="font-mono text-xs text-ink-500">{invoice.number}</span></>}:</span>
        {state ? <StatusChip tone={state.tone}>{state.label}</StatusChip> : <Unavailable />}
      </div>
      {invoice.paymentState === 'PENDING_REVIEW' && <p className="text-xs text-ink-500">اشتراكك الحالي بيفضل زي ما هو لحد ما فريق دروس يأكد وصول الدفع.</p>}
      {invoice.paymentState === 'REJECTED' && (
        <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          سبب الرفض: {invoice.rejectionReason || UNAVAILABLE}
        </p>
      )}
    </div>
  )
}

/**
 * The renewal page body (design 15): the stepper, then InstaPay instructions and the payment form beside the renewal
 * summary, the bonus note and the latest payment state. The summary shows only what the server sent (plan, period)
 * and the existing estimate helper's figures; the InstaPay account is platformPayment.js; reference, amount, receipt and submit are all
 * disabled until the renewal endpoint exists. Nothing here confirms or extends a subscription.
 */
export default function RenewalRequest({ subscription = null, usage = null, invoices = null, loadError = '' }) {
  const plan = planByKey(subscription?.planKey)
  const period = billingPeriod(subscription)
  const estimate = nextInvoiceEstimate(plan, usage?.activeStudents?.used)
  const canSubmit = SUBSCRIPTION_CAPABILITIES.canRenew
  const pending = latestRenewalState(invoices)?.invoice?.paymentState === 'PENDING_REVIEW'
  // Only the start of the next period is known from the server; its end is set by the renewal invoice.
  const nextPeriod = period.nextRenewal ? <>تبدأ {date(period.nextRenewal)}</> : null

  return (
    <div className="space-y-5">
      <div className="card p-4 sm:p-5"><Stepper current={pending ? 3 : 1} /></div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <section className="card p-5 sm:p-6" aria-labelledby="renewal-instapay-title">
            <h3 id="renewal-instapay-title" className="section-title flex items-center gap-2">
              <Smartphone size={18} className="text-grape-600" aria-hidden="true" />
              حوّل المبلغ عبر <span dir="ltr">InstaPay</span>
            </h3>
            <ol className="mt-4 space-y-3 text-sm leading-6 text-ink-700">
              {[
                <>حوّل {estimate ? <b dir="ltr">{money(estimate.total)}</b> : 'المبلغ المطلوب'} على عنوان InstaPay الخاص بدروس:{' '}
                  <InstapayAccount /></>,
                'انسخ رقم العملية من تطبيق InstaPay.',
                `ارفع صورة الإيصال بالأسفل (${RECEIPT_RULES_LABEL}).`,
              ].map((text, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-grape-500 font-display text-xs font-bold text-white">{i + 1}</span>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="card p-5 sm:p-6" aria-labelledby="renewal-payment-title">
            <h3 id="renewal-payment-title" className="section-title">بيانات الدفع</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <LockedInput id="renewal-reference" label="رقم العملية / المرجع" />
              <LockedInput id="renewal-amount" label="المبلغ المحوّل (ج.م)" />
            </div>
            <div className="mt-4"><ReceiptUploadField id="renewal-receipt" /></div>
            <p className="mt-3 text-xs text-ink-500">بعد الإرسال: الحالة «بانتظار مراجعة الدفع»، واشتراكك الحالي بيفضل شغال لحد تاريخ التجديد.</p>
            <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
              <span className="flex items-center gap-1 text-xs text-ink-500"><Lock size={12} aria-hidden="true" /> {SUBSCRIPTION_CAPABILITIES.reason}</span>
              <button type="button" disabled={!canSubmit} aria-disabled={!canSubmit} title={SUBSCRIPTION_CAPABILITIES.reason} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
                <Send size={16} aria-hidden="true" /> إرسال الإيصال للمراجعة
              </button>
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-5 sm:p-6" aria-labelledby="renewal-summary-title">
            <h3 id="renewal-summary-title" className="section-title">ملخص التجديد</h3>
            <div className="mt-2">
              <Row label="الخطة" value={plan ? <span dir="ltr">{plan.name}</span> : null} />
              <Row label="الفترة" value={nextPeriod} />
              <Row label="الاشتراك" value={money(estimate?.base) && <span dir="ltr">{money(estimate.base)}</span>} />
              <Row label={estimate ? `${estimate.extra} طلاب إضافيين × ${plan.extraStudentPrice}` : 'طلاب إضافيون'} value={money(estimate?.charge) && <span dir="ltr">{money(estimate.charge)}</span>} />
              <Row label="المطلوب" value={money(estimate?.total) && <span dir="ltr">{money(estimate.total)}</span>} strong />
            </div>
            <p className="mt-2 text-xs text-ink-500">المبلغ النهائي بيحدده الخادم في فاتورة التجديد؛ ده تقدير من خطتك واستخدامك فقط.</p>
          </section>

          <section className="card p-5 sm:p-6">
            <h3 className="flex items-center gap-2 font-display font-bold text-ink-900"><Info size={16} className="text-brand-600" aria-hidden="true" /> ملحوظة</h3>
            <p className="mt-2 text-sm leading-7 text-ink-600">مكافأة الـ {BONUS_DAYS} يوم خاصة بأول دفعة مؤكدة فقط، فمش بتتضاف في التجديد.</p>
          </section>

          <section className="card p-5 sm:p-6">
            <h3 className="mb-3 text-sm font-bold text-ink-700">حالة آخر طلب دفع</h3>
            <LatestRequest invoices={invoices} loadError={loadError} />
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-ink-200 pt-3 text-xs text-ink-500">
              الحالات الممكنة:
              {['PENDING_REVIEW', 'VERIFIED', 'REJECTED'].map((k) => <StatusChip key={k} tone={INVOICE_STATES[k].tone}>{INVOICE_STATES[k].label}</StatusChip>)}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
