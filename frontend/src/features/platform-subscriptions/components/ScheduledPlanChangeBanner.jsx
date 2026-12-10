import { CalendarClock, XCircle } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'
import { SUBSCRIPTION_CAPABILITIES, invoiceState } from '../subscription'
import { StatusChip, Unavailable } from './ApplicationPrimitives'

/**
 * The scheduled plan change on «اشتراكي» (design 22). `change` is pendingPlanChange(subscription): null renders
 * nothing. The effective date, the amount and the payment state are the server's. Cancelling stays disabled until
 * the plan-change endpoint exists.
 */
export default function ScheduledPlanChangeBanner({ change = null }) {
  if (!change) return null
  const from = change.fromPlan ? <span dir="ltr">{change.fromPlan.name}</span> : UNAVAILABLE
  const to = change.toPlan ? <span dir="ltr">{change.toPlan.name}</span> : UNAVAILABLE
  const rejected = change.stateKey === 'REJECTED'
  const payment = invoiceState(change.paymentState)
  return (
    <section role="status" className={`rounded-2xl border p-4 sm:p-5 ${rejected ? 'border-rose-200 bg-rose-50' : 'border-brand-200 bg-brand-50'}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border bg-white ${rejected ? 'border-rose-200 text-rose-700' : 'border-brand-200 text-brand-700'}`}><CalendarClock size={22} aria-hidden="true" /></span>
          <div className={`min-w-0 ${rejected ? 'text-rose-900' : 'text-brand-900'}`}>
            {rejected ? (
              <>
                <p className="font-display font-bold">طلب التغيير من {from} إلى {to} اترفض — خطتك فضلت زي ما هي.</p>
                {change.rejectionReason && <p className="mt-1 text-sm">سبب الرفض: {change.rejectionReason}</p>}
              </>
            ) : (
              <>
                <p className="font-display font-bold">
                  تغيير {change.state?.label || 'الخطة'}: من {from} إلى {to} — هيتطبق لوحده {change.effectiveDate ? fmtDate(change.effectiveDate) : UNAVAILABLE}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm leading-6">
                  <span>المبلغ المدفوع {change.amountDue != null ? <span dir="ltr">{fmtPlanMoney(change.amountDue)}</span> : UNAVAILABLE}</span>
                  <span>· الإيصال</span> {payment ? <StatusChip tone={payment.tone}>{payment.label}</StatusChip> : <Unavailable />}
                  <span>· الشهر الحالي بيكمل على {from}، ولو الدفع اترفض الخطة مش هتتغير.</span>
                </p>
              </>
            )}
          </div>
        </div>
        {!rejected && (
          <button type="button" className="btn-ghost" disabled={!SUBSCRIPTION_CAPABILITIES.canRequestPlanChange} title={SUBSCRIPTION_CAPABILITIES.reason}>
            <XCircle size={16} aria-hidden="true" /> إلغاء التغيير
          </button>
        )}
      </div>
    </section>
  )
}
