import { Link } from 'react-router-dom'
import { Gift, ReceiptText, RefreshCw } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { BONUS_DAYS, fmtPlanMoney } from '../plans'
import { isLegacy } from '../subscription'
import { SectionCard, Unavailable } from './ApplicationPrimitives'
import { RENEW_PATH } from './SubscriptionOverview'

/** One line of the invoice: a label and its amount, or the unavailable word; the total line is set larger. */
function Line({ label, value, total = false }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2.5 ${total ? 'border-t border-ink-200 pt-3.5' : ''}`}>
      <span className={total ? 'font-display text-lg font-bold text-ink-900' : 'text-sm text-ink-600'}>{label}</span>
      <span className={total ? 'font-display text-lg font-extrabold text-brand-700' : 'text-sm font-bold text-ink-900'}>
        {value == null ? <Unavailable /> : <bdi>{fmtPlanMoney(value)}</bdi>}
      </span>
    </div>
  )
}

/** The lines of a next invoice as the server priced it (`upcoming`, from upcomingInvoice()). Nothing is added up here. */
export function InvoiceLines({ upcoming }) {
  const extra = upcoming?.extraStudents
  return (
    <div>
      <Line label={upcoming?.plan ? <>اشتراك <bdi>{upcoming.plan.name}</bdi></> : 'رسوم الخطة'} value={upcoming?.baseAmount} />
      <Line label={extra > 0 && upcoming.extraStudentPrice != null ? <>طلاب إضافيين (<bdi dir="ltr">{extra} × {upcoming.extraStudentPrice}</bdi>)</> : 'طلاب إضافيين'} value={upcoming?.extraStudentsCharge} />
      <Line label="الإجمالي" value={upcoming?.total} total />
      {upcoming?.periodStart && upcoming?.periodEnd && <p className="mt-1 text-xs text-ink-500">عن الفترة من {fmtDate(upcoming.periodStart)} لحد {fmtDate(upcoming.periodEnd)}</p>}
    </div>
  )
}

/** Design 12's «فاتورة الدورة القادمة»: what the next month will cost as it stands today, and the way to pay it. */
export default function RenewalInfo({ subscription = null, upcoming = null }) {
  const legacy = isLegacy(subscription)
  return (
    <SectionCard icon={ReceiptText} title="فاتورة التجديد الجاي" aside={upcoming && <span className="text-xs text-ink-500">حسب طلابك النهارده</span>}>
      {upcoming ? <InvoiceLines upcoming={upcoming} /> : (
        <p className="rounded-xl bg-ink-50 p-4 text-sm leading-6 text-ink-600">
          {legacy ? 'مفيش خطة مسجلة على حسابك، فمفيش فاتورة تجديد.' : subscription ? 'سعر خطتك بالاتفاق ولسه ماتحددش. كلّم فريق دروس.' : 'فاتورة التجديد غير متاحة حالياً.'}
        </p>
      )}
      {!legacy && (
        <>
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-xs font-bold leading-5 text-sun-800">
            <Gift size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            الـ {BONUS_DAYS} يوم الهدية بتتضاف مرة واحدة مع أول دفعة مؤكدة، ومش بتتكرر مع التجديد.
          </p>
          <Link to={RENEW_PATH} className="btn-soft mt-4 w-full"><RefreshCw size={16} aria-hidden="true" /> تجديد الاشتراك</Link>
        </>
      )}
    </SectionCard>
  )
}
