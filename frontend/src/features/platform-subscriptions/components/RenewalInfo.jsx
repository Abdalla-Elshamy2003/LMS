import { Gift, RefreshCw } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { BONUS_DAYS, fmtPlanMoney, planByKey } from '../plans'
import { SUBSCRIPTION_CAPABILITIES, nextInvoiceEstimate } from '../subscription'
import { Field, SectionCard } from './ApplicationPrimitives'

/**
 * The next cycle: an estimate only when the server has told us both the plan and the active-student count, the
 * bonus rule, and the renewal action. Renewal stays disabled: there is no endpoint to submit a payment to.
 * `upcoming` (design 22) is the server's own invoice preview from upcomingInvoice(subscription); when it exists its
 * figures replace the estimate and are labelled as the server's. The estimate helper itself is left unchanged.
 */
export default function RenewalInfo({ subscription = null, usage = null, upcoming = null }) {
  const plan = planByKey(subscription?.planKey)
  const estimate = nextInvoiceEstimate(plan, usage?.activeStudents?.used)
  const money = (n) => (n == null ? null : fmtPlanMoney(n))
  const extraLabel = upcoming?.activeStudents != null && upcoming?.studentLimit != null
    ? `طلاب إضافيون (${upcoming.activeStudents} / ${upcoming.studentLimit})`
    : 'طلاب إضافيون'
  return (
    <SectionCard icon={RefreshCw} title={upcoming ? <>الفاتورة القادمة{upcoming.plan && <> (<span dir="ltr">{upcoming.plan.name}</span>)</>}</> : 'التجديد والفاتورة القادمة'}
      aside={<span className="text-xs text-ink-500">{upcoming ? 'المبالغ كما حسبها الخادم' : 'تقدير من خطتك واستخدامك'}</span>}>
      {upcoming ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Field label="رسوم الخطة" value={money(upcoming.baseAmount)} ltr />
          <Field label={extraLabel} value={upcoming.extraStudents} ltr />
          <Field label="رسوم الطلاب الإضافيين" value={money(upcoming.extraStudentsCharge)} ltr />
          <Field label="الإجمالي" value={money(upcoming.total)} ltr />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Field label="رسوم الخطة" value={money(estimate?.base)} ltr />
          <Field label="طلاب إضافيون" value={estimate?.extra} ltr />
          <Field label="رسوم الطلاب الإضافيين" value={money(estimate?.charge)} ltr />
          <Field label="الإجمالي المتوقع" value={money(estimate?.total)} ltr />
        </div>
      )}
      {upcoming?.periodStart && upcoming?.periodEnd && (
        <p className="mt-2 text-xs text-ink-500">الفترة: <span dir="ltr">{fmtDate(upcoming.periodStart)} → {fmtDate(upcoming.periodEnd)}</span></p>
      )}
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-xs font-bold leading-5 text-sun-800">
        <Gift size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        الـ {BONUS_DAYS} يوم الهدية تُضاف مرة واحدة فقط لأول دفعة مؤكدة، ولا تتكرر مع التجديد.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-primary" disabled={!SUBSCRIPTION_CAPABILITIES.canRenew} title={SUBSCRIPTION_CAPABILITIES.reason}>
          <RefreshCw size={16} aria-hidden="true" /> تجديد الاشتراك
        </button>
        <span className="text-xs text-ink-500">{SUBSCRIPTION_CAPABILITIES.reason}</span>
      </div>
    </SectionCard>
  )
}
