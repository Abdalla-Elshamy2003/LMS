import { AlertTriangle, ClipboardCheck, Lock, Send, ShieldCheck, Smartphone } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { fmtPlanMoney, planByKey } from '../plans'
import { INVOICE_STATES, SUBSCRIPTION_CAPABILITIES, billingPeriod, latestRenewalState, nextInvoiceEstimate } from '../subscription'
import { UNAVAILABLE } from '../applications'
import { Field, LockedInput, SectionCard, StatusChip, Unavailable } from './ApplicationPrimitives'
import ReceiptUploadField from './ReceiptUploadField'

const STEPS = ['مراجعة الفاتورة', 'الدفع عبر InstaPay', 'رفع الإيصال', 'مراجعة فريق دروس']
const date = (iso) => (iso ? fmtDate(iso) : null)
const money = (n) => (n == null ? null : fmtPlanMoney(n))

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
 * The renewal interface (design 15), inside «اشتراكي». The summary shows only what the server sent (plan, period,
 * next renewal) and the existing estimate helper's figures; the InstaPay account, reference, amount, receipt and
 * submit are all disabled until the renewal endpoint exists. Nothing here confirms or extends a subscription.
 */
export default function RenewalRequest({ subscription = null, usage = null, invoices = null, loadError = '' }) {
  const plan = planByKey(subscription?.planKey)
  const period = billingPeriod(subscription)
  const estimate = nextInvoiceEstimate(plan, usage?.activeStudents?.used)
  const canSubmit = SUBSCRIPTION_CAPABILITIES.canRenew
  const latest = latestRenewalState(invoices)
  const pending = latest?.invoice?.paymentState === 'PENDING_REVIEW'
  const periodText = period.start && period.end ? <span dir="ltr">{date(period.start)} → {date(period.end)}</span> : null

  return (
    <SectionCard icon={ClipboardCheck} title="تجديد الاشتراك">
      <ol className="flex flex-wrap gap-2" aria-label="خطوات التجديد">
        {STEPS.map((s, i) => {
          const current = pending ? i === 3 : i === 0
          return (
            <li key={s} className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${current ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600'}`} aria-current={current ? 'step' : undefined}>
              <span className={`grid h-5 w-5 place-items-center rounded-full ${current ? 'bg-white/20' : 'bg-white'}`}>{i + 1}</span> {s}
            </li>
          )
        })}
      </ol>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-4">
          <div className="rounded-xl bg-ink-50 p-4">
            <h4 className="font-display font-bold text-ink-900">ملخص التجديد</h4>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <Field label="الخطة" value={plan ? <span dir="ltr">{plan.name}</span> : null} />
              <Field label="الفترة الحالية" value={periodText} />
              <Field label="التجديد القادم" value={date(period.nextRenewal)} />
              <Field label="الاشتراك" value={money(estimate?.base)} ltr />
              <Field label={estimate ? `${estimate.extra} طلاب إضافيين × ${plan.extraStudentPrice}` : 'طلاب إضافيون'} value={money(estimate?.charge)} ltr />
              <Field label="المطلوب المتوقع" value={money(estimate?.total)} ltr />
            </div>
            <p className="mt-3 text-xs text-ink-500">المبلغ النهائي بيحدده الخادم في فاتورة التجديد؛ ده تقدير من خطتك واستخدامك فقط.</p>
          </div>
          <div className="rounded-xl bg-ink-50 p-4">
            <h4 className="mb-2 font-display text-sm font-bold text-ink-900">حالة آخر طلب دفع</h4>
            <LatestRequest invoices={invoices} loadError={loadError} />
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-ink-200 pt-3 text-xs text-ink-500">
              الحالات الممكنة:
              {['PENDING_REVIEW', 'VERIFIED', 'REJECTED'].map((k) => <StatusChip key={k} tone={INVOICE_STATES[k].tone}>{INVOICE_STATES[k].label}</StatusChip>)}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-grape-200 bg-grape-50 p-4">
            <h4 className="flex items-center gap-2 font-display font-bold text-ink-900">
              <Smartphone size={18} className="text-grape-600" aria-hidden="true" /> الدفع عبر <span dir="ltr">InstaPay</span>
            </h4>
            <p className="mt-2 flex items-start gap-2 text-sm leading-6 text-ink-600">
              <ShieldCheck size={16} className="mt-1 shrink-0 text-emerald-600" aria-hidden="true" />
              بيانات حساب InstaPay الخاص بدروس هتظهر هنا من الخادم بعد تجهيز خدمة الدفع. متحوّلش لأي حساب غير المعروض هنا رسمياً.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <LockedInput id="renewal-reference" label="رقم العملية / المرجع" />
            <LockedInput id="renewal-amount" label="المبلغ المحوّل (ج.م)" />
          </div>
          <ReceiptUploadField id="renewal-receipt" />
          <p className="text-xs text-ink-500">بعد الإرسال: الحالة «بانتظار مراجعة الدفع»، واشتراكك الحالي بيفضل شغال لحد تاريخ التجديد. الـ 14 يوم الهدية لا تُضاف مع التجديد.</p>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <span className="flex items-center gap-1 text-xs text-ink-500"><Lock size={12} aria-hidden="true" /> {SUBSCRIPTION_CAPABILITIES.reason}</span>
            <button type="button" disabled={!canSubmit} aria-disabled={!canSubmit} title={SUBSCRIPTION_CAPABILITIES.reason} className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
              <Send size={16} aria-hidden="true" /> إرسال الإيصال للمراجعة
            </button>
          </div>
        </div>
      </div>
    </SectionCard>
  )
}
