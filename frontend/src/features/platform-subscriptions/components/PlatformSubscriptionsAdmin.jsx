import { useState } from 'react'
import { AlertTriangle, CheckCircle2, FileClock, Hourglass, PieChart, Plus, TrendingUp } from 'lucide-react'
import { useResource } from '../../../hooks/useResource'
import { ErrorState, PageLoader, ProgressBar, StatTile, Tag } from '../../../components/ui'
import { fmtNum } from '../../../lib/format'
import { fmtPlanMoney } from '../plans'
import { usePlatformPlans } from '../usePlatformPlans'
import { UNAVAILABLE } from '../applications'
import { DEFAULT_ADMIN_FILTERS, filterSubscriptions, needsAttention, ownerType, planDistribution, summaryValue } from '../adminSubscriptions'
import { SectionCard, StatusChip, Unavailable } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'
import AdminSubscriptionsTable, { PaymentChip } from './AdminSubscriptionsTable'
import AdminSubscriptionPanel from './AdminSubscriptionPanel'
import StartSubscriptionDialog from './StartSubscriptionDialog'

const TILES = [
  { key: 'active', label: 'اشتراكات شغالة', icon: CheckCircle2, tone: 'success' },
  { key: 'pendingReview', label: 'مستني قرارك', hint: 'طلبات اشتراك ودفعات تجديد وتغيير خطط', icon: FileClock, tone: 'brand' },
  { key: 'expiringWithin7Days', label: 'بتخلص خلال ٧ أيام', icon: Hourglass, tone: 'sun' },
  { key: 'monthlyRentalRevenue', label: 'إيجار الشهر', hint: 'إيجار المنصة بس، من غير المبيعات', icon: TrendingUp, tone: 'mint', money: true },
]
const BAR = { starter: 'bg-mint-400', growth: 'bg-brand-500', academy: 'bg-grape-500', enterprise: 'bg-ink-700' }

/** A server figure as given (money or count), or the unavailable word; never a computed or zero stand-in. */
const tileValue = (value, money) => (value == null ? <Unavailable /> : money ? fmtPlanMoney(value) : fmtNum(value))

/** The Control Center tab «اشتراكات المنصة» (design 11), SUPER_ADMIN only: who rents the platform, and what to do about each. */
export default function PlatformSubscriptionsAdmin({ say }) {
  const summary = useResource('/admin/platform-subscriptions/summary')
  const list = useResource('/admin/platform-subscriptions')
  const plans = usePlatformPlans({ signedIn: true }).data || []
  const [filters, setFilters] = useState(DEFAULT_ADMIN_FILTERS)
  const [selectedId, setSelectedId] = useState(null)
  const [starting, setStarting] = useState(false)
  if (!list.data) return list.error ? <div className="card"><ErrorState message={list.error} onRetry={list.reload} /></div> : <PageLoader />

  const attention = needsAttention(list.data)
  const distribution = planDistribution(summary.data?.planCounts, plans)
  const selected = list.data.find((r) => r.id === selectedId) || null
  const changed = (message) => { say(message); summary.reload(); list.reload() }
  // On a phone the details sit under the table, so choosing a row has to bring them into view.
  const select = (id) => { setSelectedId(id); requestAnimationFrame(() => document.getElementById('subscription-details')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })) }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-600">{summary.data?.legacyOwners > 0 && <>{fmtNum(summary.data.legacyOwners)} حساب من قبل الخطط لسه من غير اشتراك.</>}</p>
        <button type="button" className="btn-primary" onClick={() => setStarting(true)}><Plus size={16} aria-hidden="true" /> ابدأ اشتراك لحساب موجود</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TILES.map((t) => (
          <StatTile key={t.key} label={t.label} value={tileValue(summaryValue(summary.data, t.key), t.money)} icon={t.icon} tone={t.tone} hint={t.hint} />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard icon={AlertTriangle} title="محتاج متابعة" aside={<Tag tone={attention.length ? 'warning' : 'success'}>{fmtNum(attention.length)}</Tag>}>
          {attention.length === 0 ? (
            <p className="rounded-2xl bg-emerald-50 p-4 text-center text-sm font-bold text-emerald-700">مفيش حاجة محتاجة متابعة.</p>
          ) : (
            <ul className="max-h-80 space-y-2 overflow-auto">
              {attention.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => select(r.id)} className="flex min-h-[44px] w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-200 p-3 text-start transition-colors hover:border-brand-300 hover:bg-brand-50/40">
                    <span><b className="block text-sm text-ink-900">{r.ownerName || UNAVAILABLE}</b><span className="text-xs text-ink-500">{ownerType(r.ownerType)?.label}</span></span>
                    <span className="flex flex-wrap gap-1.5">
                      <SubscriptionStatusBadge status={r.status} />
                      {['PENDING_REVIEW', 'REJECTED'].includes(r.paymentState) && <PaymentChip state={r.paymentState} />}
                      {r.planChange?.state === 'PENDING' && <StatusChip tone="amber">طالب تغيير الخطة</StatusChip>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard icon={PieChart} title="توزيع الخطط">
          {distribution ? (
            <ul className="space-y-3">
              {distribution.map(({ plan, count, percent }) => (
                <li key={plan.key}>
                  <div className="flex items-center justify-between text-sm">
                    <bdi className="font-bold text-ink-900">{plan.name}</bdi>
                    <span className="text-ink-600"><b>{fmtNum(count)}</b> <span className="text-xs text-ink-500">({fmtNum(percent)}٪)</span></span>
                  </div>
                  <ProgressBar value={percent} color={BAR[plan.key]} className="mt-1.5" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">توزيع الخطط {UNAVAILABLE}.</p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-ink-200 pt-4 text-sm">
            <div><p className="text-xs text-ink-500">حسابات مدرسين</p><p className="font-display font-bold text-ink-900">{tileValue(summaryValue(summary.data, 'teacherAccounts'))}</p></div>
            <div><p className="text-xs text-ink-500">حسابات سناتر</p><p className="font-display font-bold text-ink-900">{tileValue(summaryValue(summary.data, 'centerAccounts'))}</p></div>
          </div>
        </SectionCard>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <AdminSubscriptionsTable allRows={list.data} rows={filterSubscriptions(list.data, filters)} filters={filters} onFilters={setFilters} selectedId={selectedId} onSelect={select} plans={plans} />
        <AdminSubscriptionPanel key={selectedId} row={selected} plans={plans} onChanged={changed} />
      </div>
      {starting && <StartSubscriptionDialog plans={plans} onClose={() => setStarting(false)} onDone={() => { setStarting(false); changed('الاشتراك بدأ.') }} />}
    </div>
  )
}
