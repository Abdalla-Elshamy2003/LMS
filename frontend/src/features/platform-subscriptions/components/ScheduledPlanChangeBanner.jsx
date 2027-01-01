import { useState } from 'react'
import { CalendarClock, XCircle } from 'lucide-react'
import api from '../../../lib/api'
import { fmtDate } from '../../../lib/format'
import { useAction } from '../../../hooks/useResource'
import { ConfirmDialog } from '../../_shared'
import { fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'

/**
 * The open plan change on «اشتراكي» (design 22): waiting for Droos, or accepted and waiting for the renewal that starts
 * it. `change` is pendingPlanChange(subscription); null renders nothing. The date and the price are the server's.
 */
export default function ScheduledPlanChangeBanner({ change = null, onCancelled }) {
  const [asking, setAsking] = useState(false)
  const cancel = useAction(() => api.delete(`/me/platform-subscription/plan-change-requests/${change.id}`), { onSuccess: () => { setAsking(false); onCancelled('الطلب اتلغى.') } })
  if (!change) return null
  const from = <bdi>{change.fromPlan?.name || UNAVAILABLE}</bdi>
  const to = <bdi>{change.toPlan?.name || UNAVAILABLE}</bdi>
  const accepted = change.stateKey === 'SCHEDULED'
  return (
    <section role="status" className="rounded-2xl border border-brand-200 bg-brand-50 p-4 sm:p-5">
      {asking && (
        <ConfirmDialog title="تلغي طلب تغيير الخطة؟" confirmLabel="الغي الطلب" pending={cancel.pending} error={cancel.error} onConfirm={() => cancel.run()} onClose={() => setAsking(false)}>
          <p>هتفضل على خطتك الحالية، وتقدر تبعت طلب جديد في أي وقت.</p>
        </ConfirmDialog>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-brand-200 bg-white text-brand-700"><CalendarClock size={22} aria-hidden="true" /></span>
          <div className="min-w-0 text-brand-900">
            <p className="font-display font-bold">{accepted ? <>طلبك اتقبل: من {from} لـ {to}</> : <>طلب تغيير الخطة من {from} لـ {to} عند فريق دروس</>}</p>
            <p className="mt-1 text-sm leading-6">
              {accepted
                ? <>الخطة الجديدة هتبدأ {change.effectiveDate ? fmtDate(change.effectiveDate) : 'مع التجديد الجاي'} بعد ما تدفع فاتورة التجديد{change.amountDue != null && <>، وسعرها <bdi>{fmtPlanMoney(change.amountDue)}</bdi> في الشهر</>}.</>
                : 'هيوصلك إشعار بالرد. خطتك الحالية ماشية زي ما هي.'}
            </p>
          </div>
        </div>
        <button type="button" className="btn-ghost" onClick={() => setAsking(true)}><XCircle size={16} aria-hidden="true" /> الغي الطلب</button>
      </div>
    </section>
  )
}
