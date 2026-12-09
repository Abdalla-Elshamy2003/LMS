import { useState } from 'react'
import { AlertTriangle, CheckCircle2, FileClock, Hourglass, Info, PieChart, TrendingUp } from 'lucide-react'
import { ProgressBar } from '../../../components/ui'
import { fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'
import { DEFAULT_ADMIN_FILTERS, filterSubscriptions, needsAttention, ownerType, planDistribution, summaryValue } from '../adminSubscriptions'
import { SectionCard, Unavailable } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'
import AdminSubscriptionsTable, { PaymentChip } from './AdminSubscriptionsTable'
import AdminSubscriptionPanel from './AdminSubscriptionPanel'

const TILES = [
  { key: 'active', label: 'اشتراكات نشطة', icon: CheckCircle2, tint: 'bg-emerald-50 text-emerald-600' },
  { key: 'pendingReview', label: 'طلبات بانتظار المراجعة', icon: FileClock, tint: 'bg-brand-50 text-brand-600' },
  { key: 'expiringWithin7Days', label: 'تنتهي خلال 7 أيام', icon: Hourglass, tint: 'bg-amber-50 text-amber-600' },
  { key: 'monthlyRentalRevenue', label: 'الإيراد الشهري المتكرر', hint: 'إيجار المنصة فقط — بدون المبيعات', icon: TrendingUp, tint: 'bg-sky-50 text-sky-600', money: true },
]
const BAR = { starter: 'bg-sky-400', growth: 'bg-brand-500', academy: 'bg-violet-500', enterprise: 'bg-ink-700' }

/**
 * The Control Center tab «اشتراكات المنصة» (design 11), SUPER_ADMIN only. `summary` and `subscriptions` are the
 * future admin endpoints' responses; both are null today, so every figure and the table read "غير متاح" — never 0.
 */
export default function PlatformSubscriptionsAdmin({ summary = null, subscriptions = null }) {
  const [filters, setFilters] = useState(DEFAULT_ADMIN_FILTERS)
  const [selectedId, setSelectedId] = useState(null)
  const rows = filterSubscriptions(subscriptions, filters)
  const attention = needsAttention(subscriptions)
  const distribution = planDistribution(summary?.planCounts)
  const selected = Array.isArray(subscriptions) ? subscriptions.find((r) => r.id === selectedId) || null : null

  return (
    <div className="space-y-5">
      {!summary && !subscriptions && (
        <p className="flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          بيانات اشتراكات المدرسين والسناتر غير متاحة بعد، وستظهر هنا بعد ربط الواجهة الخلفية. لا تُعرض أي أرقام تقديرية.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TILES.map((t) => {
          const value = summaryValue(summary, t.key)
          return (
            <div key={t.key} className="card p-5">
              <span className={`grid h-11 w-11 place-items-center rounded-2xl ${t.tint}`}><t.icon size={20} aria-hidden="true" /></span>
              <p className="mt-3 text-2xl font-black text-ink-800">{value == null ? <Unavailable /> : t.money ? fmtPlanMoney(value) : value.toLocaleString('ar-EG')}</p>
              <p className="text-sm font-bold text-ink-600">{t.label}</p>
              {t.hint && <p className="text-xs text-ink-400">{t.hint}</p>}
            </div>
          )
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard icon={PieChart} title="توزيع الخطط">
          {distribution ? (
            <ul className="space-y-3">
              {distribution.map(({ plan, count, percent }) => (
                <li key={plan.key}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-ink-800" dir="ltr">{plan.name}</span>
                    <span className="text-ink-600"><b>{count}</b> <span className="text-xs text-ink-400">({percent}%)</span></span>
                  </div>
                  <ProgressBar value={percent} color={BAR[plan.key]} className="mt-1.5" />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">توزيع الخطط {UNAVAILABLE}.</p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-ink-100 pt-4 text-sm">
            <div><p className="text-xs text-ink-400">حسابات مدرسين</p><p className="font-black text-ink-800">{summaryValue(summary, 'teacherAccounts') ?? <Unavailable />}</p></div>
            <div><p className="text-xs text-ink-400">حسابات سناتر</p><p className="font-black text-ink-800">{summaryValue(summary, 'centerAccounts') ?? <Unavailable />}</p></div>
          </div>
        </SectionCard>

        <SectionCard icon={AlertTriangle} title="يحتاج متابعة" aside={attention && <span className="chip border border-amber-200 bg-amber-50 text-amber-700">{attention.length}</span>}>
          {attention == null ? (
            <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">قائمة المتابعة {UNAVAILABLE}.</p>
          ) : attention.length === 0 ? (
            <p className="rounded-2xl bg-emerald-50 p-4 text-center text-sm font-bold text-emerald-700">لا يوجد ما يحتاج متابعة.</p>
          ) : (
            <ul className="space-y-2">
              {attention.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSelectedId(r.id)} className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-ink-100 p-3 text-right hover:bg-ink-50">
                    <span><b className="block text-sm text-ink-800">{r.ownerName || UNAVAILABLE}</b><span className="text-xs text-ink-400">{ownerType(r.ownerType)?.label}</span></span>
                    <span className="flex flex-wrap gap-1.5"><SubscriptionStatusBadge status={r.status} /><PaymentChip state={r.paymentState} /></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <AdminSubscriptionsTable allRows={subscriptions} rows={rows} filters={filters} onFilters={setFilters} selectedId={selectedId} onSelect={setSelectedId} />
        <AdminSubscriptionPanel row={selected} />
      </div>
    </div>
  )
}
