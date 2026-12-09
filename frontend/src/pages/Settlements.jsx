import { useState } from 'react'
import { Info, Lock } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EmptyState } from '../components/ui'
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
  const [period, setPeriod] = useState('')
  if (!canViewSettlements(user?.role)) {
    return <div className="card"><EmptyState icon={Lock} title="الصفحة غير متاحة لحسابك" hint="التسويات وحصة المبيعات خاصة بحسابات المدرسين والسناتر." /></div>
  }

  const summary = null
  const lines = null
  const payouts = null
  const periods = Array.isArray(summary?.periods) ? summary.periods : []
  const check = breakdownCheck(summary)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="flex max-w-3xl items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-7 text-sky-800">
          <Info size={16} className="mt-1.5 shrink-0" aria-hidden="true" />
          <span>
            <b>حصة المبيعات منفصلة عن اشتراك المنصة.</b> الأرقام هنا من تحصيلات طلابك فقط: من الصافي المؤهل بعد رسوم الدفع والضرائب،
            {' '}<b>{REVENUE_SHARE.ownerPercent}% ليك و{REVENUE_SHARE.platformPercent}% لدروس</b>. إيجارك الشهري له فواتير مستقلة في «اشتراكي».
            {' '}بيانات التسويات غير متاحة بعد، وستظهر هنا بعد ربط الواجهة الخلفية.
          </span>
        </p>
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
