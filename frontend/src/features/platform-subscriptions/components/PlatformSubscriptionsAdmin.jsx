import { useState } from 'react'
import { AlertTriangle, CheckCircle2, FileClock, Hourglass, PieChart, TrendingUp } from 'lucide-react'
import { ProgressBar, StatTile, Tag } from '../../../components/ui'
import { Notice } from '../../_shared'
import { fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'
import { DEFAULT_ADMIN_FILTERS, filterSubscriptions, needsAttention, ownerType, planDistribution, summaryValue } from '../adminSubscriptions'
import { SectionCard, Unavailable } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'
import AdminSubscriptionsTable, { PaymentChip } from './AdminSubscriptionsTable'
import AdminSubscriptionPanel from './AdminSubscriptionPanel'

const TILES = [
  { key: 'active', label: 'اشتراكات نشطة', icon: CheckCircle2, tone: 'success' },
  { key: 'pendingReview', label: 'طلبات بانتظار المراجعة', icon: FileClock, tone: 'brand' },
  { key: 'expiringWithin7Days', label: 'تنتهي خلال 7 أيام', icon: Hourglass, tone: 'sun' },
  { key: 'monthlyRentalRevenue', label: 'الإيراد الشهري المتكرر', hint: 'إيجار المنصة فقط — بدون المبيعات', icon: TrendingUp, tone: 'mint', money: true },
]
const BAR = { starter: 'bg-mint-400', growth: 'bg-brand-500', academy: 'bg-grape-500', enterprise: 'bg-ink-700' }

/** A server figure as given (money or count), or the unavailable word; never a computed or zero stand-in. */
const tileValue = (value, money) => (value == null ? <Unavailable /> : money ? fmtPlanMoney(value) : value.toLocaleString('ar-EG'))

/**
 * The Control Center tab «اشتراكات المنصة» (design 11), SUPER_ADMIN only. `summary` and `subscriptions` are the
 * future admin endpoints' responses; both are null today, so every figure and the table read "غير متاح" — never 0.
 */
export default function PlatformSubscriptionsAdmin({ summary = null, subscriptions = null, plans = [] }) {
  const [filters, setFilters] = useState(DEFAULT_ADMIN_FILTERS)
  const [selectedId, setSelectedId] = useState(null)
  const rows = filterSubscriptions(subscriptions, filters)
  const attention = needsAttention(subscriptions)
  const distribution = planDistribution(summary?.planCounts, plans)
  const selected = Array.isArray(subscriptions) ? subscriptions.find((r) => r.id === selectedId) || null : null

  return (
    <div className="space-y-5">
      {!summary && !subscriptions && (
        <Notice tone="info">
          بيانات اشتراكات المدرسين والسناتر غير متاحة بعد، وستظهر هنا بعد ربط الواجهة الخلفية. لا تُعرض أي أرقام تقديرية.
        </Notice>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TILES.map((t) => (
          <StatTile key={t.key} label={t.label} value={tileValue(summaryValue(summary, t.key), t.money)} icon={t.icon} tone={t.tone} hint={t.hint} />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard icon={PieChart} title="توزيع الخطط">
          {distribution ? (
            <ul className="space-y-3">
              {distribution.map(({ plan, count, percent }) => (
                <li key={plan.key}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-ink-900" dir="ltr">{plan.name}</span>
                    <span className="text-ink-600"><b>{count}</b> <span className="text-xs text-ink-500">({percent}%)</span></span>
                  </div>
                  <ProgressBar value={percent} color={BAR[plan.key]} className="mt-1.5" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">توزيع الخطط {UNAVAILABLE}.</p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-ink-200 pt-4 text-sm">
            <div><p className="text-xs text-ink-500">حسابات مدرسين</p><p className="font-display font-bold text-ink-900">{summaryValue(summary, 'teacherAccounts') ?? <Unavailable />}</p></div>
            <div><p className="text-xs text-ink-500">حسابات سناتر</p><p className="font-display font-bold text-ink-900">{summaryValue(summary, 'centerAccounts') ?? <Unavailable />}</p></div>
          </div>
        </SectionCard>

        <SectionCard icon={AlertTriangle} title="يحتاج متابعة" aside={attention && <Tag tone="warning">{attention.length}</Tag>}>
          {attention == null ? (
            <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">قائمة المتابعة {UNAVAILABLE}.</p>
          ) : attention.length === 0 ? (
            <p className="rounded-2xl bg-emerald-50 p-4 text-center text-sm font-bold text-emerald-700">لا يوجد ما يحتاج متابعة.</p>
          ) : (
            <ul className="space-y-2">
              {attention.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSelectedId(r.id)} className="flex min-h-[44px] w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-200 p-3 text-start transition-colors hover:border-brand-300 hover:bg-brand-50/40">
                    <span><b className="block text-sm text-ink-900">{r.ownerName || UNAVAILABLE}</b><span className="text-xs text-ink-500">{ownerType(r.ownerType)?.label}</span></span>
                    <span className="flex flex-wrap gap-1.5"><SubscriptionStatusBadge status={r.status} /><PaymentChip state={r.paymentState} /></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <AdminSubscriptionsTable allRows={subscriptions} rows={rows} filters={filters} onFilters={setFilters} selectedId={selectedId} onSelect={setSelectedId} plans={plans} />
        <AdminSubscriptionPanel row={selected} plans={plans} />
      </div>
    </div>
  )
}
