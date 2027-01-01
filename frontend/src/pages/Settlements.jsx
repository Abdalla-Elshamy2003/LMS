import { useState } from 'react'
import { Lock } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EmptyState } from '../components/ui'
import { usePlatformSubscription } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import PageHero from '../components/shell/PageHero'
import { Notice } from '../features/_shared'
import { REVENUE_SHARE } from '../features/platform-subscriptions/plans'
import { breakdownCheck, canViewSettlements, periodLabel } from '../features/platform-subscriptions/billing'
import SettlementSummary from '../features/platform-subscriptions/components/SettlementSummary'
import RevenueShareBreakdown from '../features/platform-subscriptions/components/RevenueShareBreakdown'
import PayoutHistory from '../features/platform-subscriptions/components/PayoutHistory'

/**
 * «التسويات والأرباح»: the sales revenue share of a TEACHER or CENTER_ADMIN, separate from the platform rental
 * («اشتراكي») and from a center's classroom accounting («الحسابات»). Routes have no role guard, so any other role
 * that opens the URL gets a notice and no financial content. No endpoint exists yet, so the data stays null and
 * every figure reads "غير متاح". Integration will load the summary, lines and payouts for the chosen period here.
 */
export default function Settlements() {
  const { user } = useAuth()
  const { notOwner } = usePlatformSubscription()
  const [period, setPeriod] = useState('')
  if (!canViewSettlements(user?.role) || notOwner) {
    // Off this role's menu, so the header cannot read the menu item: it is named here instead.
    return (
      <div className="space-y-5">
        <PageHero title="التسويات والأرباح" group="money" />
        <div className="card"><EmptyState icon={Lock} title="الصفحة غير متاحة لحسابك" hint="التسويات وحصة المبيعات خاصة بأصحاب الأكاديميات والسناتر." /></div>
      </div>
    )
  }

  const summary = null
  const lines = null
  const payouts = null
  const periods = Array.isArray(summary?.periods) ? summary.periods : []
  const check = breakdownCheck(summary)
  return (
    <div className="space-y-5">
      {/* Title, description and picture come from the «التسويات والأرباح» menu item and the user's role. */}
      <PageHero />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Notice tone="info" className="max-w-3xl flex-1">
          <span className="font-normal leading-7">
            <b>حصة المبيعات منفصلة عن اشتراك المنصة.</b> الأرقام هنا من تحصيلات طلابك فقط: من الصافي المؤهل بعد رسوم الدفع والضرائب،
            {' '}<b>{REVENUE_SHARE.ownerPercent}% ليك و{REVENUE_SHARE.platformPercent}% لدروس</b>. إيجارك الشهري له فواتير مستقلة في «اشتراكي».
            {' '}بيانات التسويات غير متاحة بعد، وستظهر هنا بعد ربط الواجهة الخلفية.
          </span>
        </Notice>
        <label className="min-w-[180px]">
          <span className="label">فترة التسوية</span>
          <select className="input" value={period} onChange={(e) => setPeriod(e.target.value)} disabled={periods.length === 0}>
            <option value="">{periods.length === 0 ? 'الفترات غير متاحة' : 'الفترة الحالية'}</option>
            {periods.map((p) => <option key={p} value={p}>{periodLabel(p) || p}</option>)}
          </select>
        </label>
      </div>
      <SettlementSummary summary={summary} check={check}>
        <RevenueShareBreakdown summary={summary} check={check} lines={lines} />
      </SettlementSummary>
      <PayoutHistory payouts={payouts} />
    </div>
  )
}
