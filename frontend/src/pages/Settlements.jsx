import { useState } from 'react'
import { Lock } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { useAction, useResource } from '../hooks/useResource'
import { EmptyState, ErrorState, PageLoader } from '../components/ui'
import { usePlatformSubscription } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import PageHero from '../components/shell/PageHero'
import { Notice } from '../features/_shared'
import { REVENUE_SHARE } from '../features/platform-subscriptions/plans'
import { breakdownCheck, canViewSettlements, periodLabel } from '../features/platform-subscriptions/billing'
import SettlementSummary from '../features/platform-subscriptions/components/SettlementSummary'
import RevenueShareBreakdown from '../features/platform-subscriptions/components/RevenueShareBreakdown'
import PayoutHistory from '../features/platform-subscriptions/components/PayoutHistory'

/** The figures, the refunds and the payouts of one owner; only the breakdown follows the chosen period. */
function OwnerSettlements() {
  const [period, setPeriod] = useState('')
  const [sent, setSent] = useState(false)
  const params = period ? { period } : undefined
  const summary = useResource('/me/settlements/summary', { params })
  const lines = useResource('/me/settlements/lines', { params: { ...params, adjustmentsOnly: true } })
  const payouts = useResource('/me/settlements/payouts')
  const request = useAction(() => api.post('/me/settlements/requests'), { onSuccess: () => { setSent(true); summary.reload(); payouts.reload() } })
  if (!summary.data) return summary.error ? <div className="card"><ErrorState message={summary.error} onRetry={summary.reload} /></div> : <PageLoader />
  const s = summary.data
  const check = breakdownCheck(s)
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Notice tone="info" className="w-full max-w-3xl sm:w-auto sm:flex-1">
          <span className="font-normal leading-7">
            الأرقام دي من بيع كورساتك وأكوادها: <b>{REVENUE_SHARE.ownerPercent}% ليك و{REVENUE_SHARE.platformPercent}% لدروس</b> من الصافي. الإيجار الشهري للمنصة حاجة تانية، وفواتيره في «اشتراكي».
          </span>
        </Notice>
        <label className="min-w-[180px]">
          <span className="label">الفترة</span>
          <select className="input" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="">كل الفترات</option>
            {s.periods.map((p) => <option key={p} value={p}>{periodLabel(p) || p}</option>)}
          </select>
        </label>
      </div>
      <Notice tone="success">{sent && 'طلبك وصل لفريق دروس.'}</Notice>
      <Notice tone="danger">{summary.error}</Notice>
      <SettlementSummary summary={s} check={check} request={request} hasOpenRequest={Boolean(payouts.data?.some((p) => p.status === 'REQUESTED'))}>
        <RevenueShareBreakdown summary={s} check={check} lines={lines.data} />
      </SettlementSummary>
      {payouts.error && !payouts.data ? <div className="card"><ErrorState message={payouts.error} onRetry={payouts.reload} /></div>
        : payouts.data ? <PayoutHistory payouts={payouts.data} /> : <PageLoader />}
    </>
  )
}

/**
 * «التسويات والأرباح»: the sales revenue share of a TEACHER or CENTER_ADMIN, separate from the platform rental
 * («اشتراكي») and from a center's classroom accounting («الحسابات»). Routes have no role guard, so any other role
 * that opens the URL gets a notice and no financial content.
 */
export default function Settlements() {
  const { user } = useAuth()
  const { notOwner, loading } = usePlatformSubscription()
  if (!canViewSettlements(user?.role) || notOwner) {
    // Off this role's menu, so the header cannot read the menu item: it is named here instead.
    return (
      <div className="space-y-5">
        <PageHero title="التسويات والأرباح" group="money" />
        <div className="card"><EmptyState icon={Lock} title="الصفحة غير متاحة لحسابك" hint="التسويات وحصة المبيعات خاصة بأصحاب الأكاديميات والسناتر." /></div>
      </div>
    )
  }
  return (
    <div className="space-y-5">
      {/* Title, description and picture come from the «التسويات والأرباح» menu item and the user's role. */}
      <PageHero />
      {loading ? <PageLoader /> : <OwnerSettlements />}
    </div>
  )
}
