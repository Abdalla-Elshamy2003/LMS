import { Link } from 'react-router-dom'
import { Gift, ReceiptText, RefreshCw } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { BONUS_DAYS, fmtPlanMoney, planByKey } from '../plans'
import { nextInvoiceEstimate } from '../subscription'
import { SectionCard, Unavailable } from './ApplicationPrimitives'
import { RENEW_PATH } from './SubscriptionOverview'

/** One line of the invoice: a label and its amount, or the unavailable word; the total line is set larger. */
function Line({ label, value, total = false }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2.5 ${total ? 'border-t border-ink-200 pt-3.5' : ''}`}>
      <span className={total ? 'font-display text-lg font-bold text-ink-900' : 'text-sm text-ink-600'}>{label}</span>
      <span className={total ? 'font-display text-lg font-extrabold text-brand-700' : 'text-sm font-bold text-ink-900'} dir="ltr">
        {value == null ? <Unavailable /> : value}
      </span>
    </div>
  )
}

/**
 * Design 12's «فاتورة الدورة القادمة»: an estimate only when the server has told us both the plan and the
 * active-student count, the bonus rule, and a link to the renewal page (design 15). `upcoming` (design 22) is the
 * server's own invoice preview from upcomingInvoice(subscription); when it exists its figures replace the estimate
 * and are labelled as the server's. The estimate helper itself is left unchanged.
 */
export default function RenewalInfo({ subscription = null, usage = null, upcoming = null }) {
  const plan = planByKey(subscription?.planKey)
  const estimate = nextInvoiceEstimate(plan, usage?.activeStudents?.used)
  const money = (n) => (n == null ? null : fmtPlanMoney(n))
  const base = upcoming ? upcoming.baseAmount : estimate?.base
  const extra = upcoming ? upcoming.extraStudents : estimate?.extra
  const charge = upcoming ? upcoming.extraStudentsCharge : estimate?.charge
  const total = upcoming ? upcoming.total : estimate?.total
  const unit = upcoming ? upcoming.plan?.extraStudentPrice ?? plan?.extraStudentPrice : plan?.extraStudentPrice
  const planName = upcoming?.plan?.name || plan?.name
  return (
    <SectionCard icon={ReceiptText} title={<>فاتورة الدورة القادمة{upcoming?.plan && <> (<span dir="ltr">{upcoming.plan.name}</span>)</>}</>}
      aside={<span className="text-xs text-ink-500">{upcoming ? 'المبالغ كما حسبها الخادم' : 'تقدير من خطتك واستخدامك'}</span>}>
      <div>
        <Line label={planName ? <>اشتراك <span dir="ltr">{planName}</span></> : 'رسوم الخطة'} value={money(base)} />
        <Line label={extra != null && unit != null ? `${extra} طلاب إضافيين × ${unit} ج.م` : 'طلاب إضافيون'} value={money(charge)} />
        <Line label={upcoming ? 'الإجمالي' : 'الإجمالي المتوقع'} value={money(total)} total />
      </div>
      {upcoming?.periodStart && upcoming?.periodEnd && (
        <p className="mt-1 text-xs text-ink-500">الفترة: <span dir="ltr">{fmtDate(upcoming.periodStart)} → {fmtDate(upcoming.periodEnd)}</span></p>
      )}
      <p className="mt-3 flex items-start gap-2 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-xs font-bold leading-5 text-sun-800">
        <Gift size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        الـ {BONUS_DAYS} يوم الهدية تُضاف مرة واحدة فقط لأول دفعة مؤكدة، ولا تتكرر مع التجديد.
      </p>
      <Link to={RENEW_PATH} className="btn-soft mt-4 w-full">
        <RefreshCw size={16} aria-hidden="true" /> تجديد الاشتراك
      </Link>
    </SectionCard>
  )
}
