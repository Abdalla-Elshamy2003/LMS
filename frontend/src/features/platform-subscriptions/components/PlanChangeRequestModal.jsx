import { ArrowUpDown, Lock, Send, ShieldCheck, Smartphone } from 'lucide-react'
import { Modal } from '../../../components/ui'
import { fmtDate } from '../../../lib/format'
import { fmtPlanMoney, planPriceLabel, storageShort, teachersLabel } from '../plans'
import { PLAN_CHANGE_STATES, SUBSCRIPTION_CAPABILITIES } from '../subscription'
import { LockedInput, StatusChip, Unavailable } from './ApplicationPrimitives'
import ReceiptUploadField from './ReceiptUploadField'

const money = (n) => (n == null ? <Unavailable /> : <span dir="ltr">{fmtPlanMoney(n)}</span>)
const date = (iso) => (iso ? fmtDate(iso) : <Unavailable />)

function PlanCard({ plan, tag, highlight = false, footer }) {
  return (
    <div className={`rounded-xl border p-4 ${highlight ? 'border-brand-300 bg-brand-50' : 'border-ink-200 bg-white'}`}>
      <StatusChip tone={highlight ? 'brand' : 'ink'}>{tag}</StatusChip>
      {plan ? (
        <>
          <p className="mt-2 font-display font-bold text-ink-900"><span dir="ltr">{plan.name}</span> · {planPriceLabel(plan)}</p>
          <p className="mt-1 text-xs text-ink-600">{teachersLabel(plan.teacherLimit)} · {plan.studentLimit} طالب نشط · <span dir="ltr">{storageShort(plan)}</span></p>
        </>
      ) : <p className="mt-2 font-bold text-ink-900">الخطة الحالية <Unavailable /></p>}
      <p className="mt-2 text-xs font-bold text-ink-800">{footer}</p>
    </div>
  )
}

function Row({ label, value, total = false }) {
  return (
    <div className={`flex items-center justify-between gap-3 px-4 py-2.5 ${total ? 'bg-ink-50 font-display font-bold text-ink-900' : 'text-ink-700'}`}>
      <span>{label}</span><span className="font-bold">{value}</span>
    </div>
  )
}

/**
 * «طلب تغيير الخطة» (design 21): pay now, the new plan starts on the server's effective date, the current month
 * finishes on the current plan. `quote` is the server's answer to the request (effective date, amounts, the InstaPay
 * account to pay to) and is null today, so every figure reads "غير متاح": nothing is prorated or computed here,
 * "first of next month" is never assumed, and the submit stays disabled until the endpoint exists.
 */
export default function PlanChangeRequestModal({ open, onClose, currentPlan = null, targetPlan = null, quote = null }) {
  const canSubmit = SUBSCRIPTION_CAPABILITIES.canRequestPlanChange
  const extraLabel = quote?.activeStudents != null && quote?.studentLimit != null
    ? <>طلاب إضافيين (<span dir="ltr">{quote.activeStudents} نشط من {quote.studentLimit}</span>)</>
    : 'طلاب إضافيين'
  const footer = (
    <>
      <span className="flex items-center gap-1 text-xs text-ink-500"><Lock size={12} aria-hidden="true" /> {SUBSCRIPTION_CAPABILITIES.reason}</span>
      <div className="ms-auto flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
        <button type="button" disabled={!canSubmit} aria-disabled={!canSubmit} title={SUBSCRIPTION_CAPABILITIES.reason} className="btn-primary disabled:cursor-not-allowed">
          <Send size={16} aria-hidden="true" /> ادفع وجدول التغيير
        </button>
      </div>
    </>
  )
  return (
    <Modal open={open} onClose={onClose} wide icon={ArrowUpDown} footer={footer} title={<>تغيير الخطة إلى <span dir="ltr">{targetPlan?.name}</span></>}>
      <div className="space-y-4 text-sm leading-7 text-ink-600">
        <p>
          ادفع دلوقتي، والخطة الجديدة <b className="text-ink-900">تتفعل لوحدها في تاريخ السريان</b> اللي بيحدده الخادم.
          الشهر الحالي بيكمل على خطتك الحالية من غير أي فرق في السعر.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <PlanCard plan={currentPlan} tag="الحالية" footer={<>لحد {date(quote?.currentPeriodEnd)}</>} />
          <PlanCard plan={targetPlan} tag="الجديدة" highlight footer={<>تبدأ لوحدها {date(quote?.effectiveDate)}</>} />
        </div>
        <div className="divide-y divide-ink-200 overflow-hidden rounded-xl border border-ink-200">
          <Row label={<>رسوم <span dir="ltr">{targetPlan?.name}</span> للفترة الجاية</>} value={money(quote?.baseAmount)} />
          <Row label={extraLabel} value={money(quote?.extraStudentsCharge)} />
          <Row label="المطلوب دفعه دلوقتي" value={money(quote?.amountDue)} total />
        </div>
        <p className="text-xs text-ink-500">المبلغ وتاريخ السريان بيحسبهم الخادم؛ مفيش أي حساب للفرق أو التناسب هنا.</p>

        <div className="rounded-xl border border-grape-200 bg-grape-50 p-4">
          <h4 className="flex items-center gap-2 font-display font-bold text-ink-900"><Smartphone size={18} className="text-grape-600" aria-hidden="true" /> الدفع عبر <span dir="ltr">InstaPay</span></h4>
          <p className="mt-2 flex items-start gap-2 text-sm leading-6 text-ink-600">
            <ShieldCheck size={16} className="mt-1 shrink-0 text-emerald-600" aria-hidden="true" />
            {quote?.paymentAccount
              ? <span>حوّل المبلغ على حساب دروس: <b dir="ltr" className="font-mono">{quote.paymentAccount}</b></span>
              : <span>بيانات حساب InstaPay الخاص بدروس هتظهر هنا من الخادم بعد تجهيز خدمة الدفع. متحوّلش لأي حساب غير المعروض هنا رسمياً.</span>}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <LockedInput id="plan-change-reference" label={<>رقم عملية <span dir="ltr">InstaPay</span></>} />
          <LockedInput id="plan-change-amount" label="المبلغ المحوّل (ج.م)" />
        </div>
        <ReceiptUploadField id="plan-change-receipt" />
        <p className="rounded-xl bg-ink-50 px-4 py-3 text-xs leading-6 text-ink-700">
          بعد ما الأدمن يأكد الدفع، الخطة بتتغير لوحدها في تاريخ السريان. لو الدفع اترفض خطتك بتفضل زي ما هي.
        </p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
          حالات الطلب:
          {Object.entries(PLAN_CHANGE_STATES).map(([key, s]) => <StatusChip key={key} tone={s.tone}>{s.label}</StatusChip>)}
        </div>
      </div>
    </Modal>
  )
}
