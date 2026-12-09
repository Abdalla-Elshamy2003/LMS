import { Search, SearchX, ServerOff } from 'lucide-react'
import { EmptyState } from '../../../components/ui'
import { fmtDate } from '../../../lib/format'
import { planByKey } from '../plans'
import { UNAVAILABLE } from '../applications'
import { DEFAULT_ADMIN_FILTERS, FILTER_OPTIONS, ownerType } from '../adminSubscriptions'
import { StatusChip, Unavailable } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'
import InvoiceStateBadge from './InvoiceStateBadge'

const SELECTS = [
  ['status', 'كل الحالات'],
  ['plan', 'كل الخطط'],
  ['ownerType', 'مدرس / سنتر'],
  ['payment', 'حالة الدفع'],
]

/** "used / limit" from a server usage pair, or the unavailable word. */
export function UsagePair({ pair }) {
  const ok = typeof pair?.used === 'number' && typeof pair?.limit === 'number'
  return ok ? <span dir="ltr">{pair.used} / {pair.limit}</span> : <Unavailable />
}

/** The latest payment state in dense admin cells; kept as a named export for the panel and the overview. */
export const PaymentChip = ({ state }) => <InvoiceStateBadge state={state} fallback="text" />

/**
 * Search, filters and the subscriptions table. `allRows` is the server's list (null = unavailable, which disables
 * the toolbar); `rows` is the filtered view. Selecting a row only opens it in the side panel.
 */
export default function AdminSubscriptionsTable({ allRows, rows, filters, onFilters, selectedId, onSelect }) {
  const unavailable = !Array.isArray(allRows)
  const set = (key) => (e) => onFilters({ ...filters, [key]: e.target.value })
  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center gap-2 p-3">
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">ابحث باسم العميل</span>
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input type="search" className="input pr-9" placeholder="ابحث باسم العميل" value={filters.q} onChange={set('q')} disabled={unavailable} />
        </label>
        {SELECTS.map(([key, all]) => (
          <select key={key} aria-label={all} className="input w-auto min-w-[140px]" value={filters[key]} onChange={set(key)} disabled={unavailable}>
            <option value="">{all}</option>
            {FILTER_OPTIONS[key].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        {!unavailable && JSON.stringify(filters) !== JSON.stringify(DEFAULT_ADMIN_FILTERS) && (
          <button type="button" className="btn-ghost text-xs" onClick={() => onFilters(DEFAULT_ADMIN_FILTERS)}>مسح الفلاتر</button>
        )}
      </div>

      <div className="card overflow-hidden">
        {unavailable ? (
          <EmptyState icon={ServerOff} title={`قائمة الاشتراكات ${UNAVAILABLE}`} hint="ستظهر اشتراكات المدرسين والسناتر هنا بعد ربط الواجهة الخلفية." />
        ) : allRows.length === 0 ? (
          <EmptyState icon={SearchX} title="لا توجد اشتراكات بعد" />
        ) : rows.length === 0 ? (
          <EmptyState icon={SearchX} title="لا توجد نتائج مطابقة" hint="جرّب تغيير البحث أو الفلاتر." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-right text-sm">
              <thead className="bg-ink-50 text-xs text-ink-500">
                <tr>{['العميل', 'الخطة', 'الحالة', 'التجديد القادم', 'مدرسين', 'طلاب', 'الدفع'].map((h) => <th key={h} className="px-4 py-3 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {rows.map((r) => {
                  const plan = planByKey(r.planKey)
                  const selected = r.id === selectedId
                  return (
                    <tr key={r.id} className={`cursor-pointer transition hover:bg-brand-50/40 ${selected ? 'bg-brand-50/60' : ''}`} onClick={() => onSelect(r.id)}>
                      <td className="px-4 py-3">
                        <button type="button" className="text-right font-bold text-ink-800 hover:text-brand-700" aria-pressed={selected} onClick={(e) => { e.stopPropagation(); onSelect(r.id) }}>
                          {r.ownerName || UNAVAILABLE}
                        </button>
                        <p className="text-xs text-ink-400">{ownerType(r.ownerType)?.label || UNAVAILABLE}</p>
                      </td>
                      <td className="px-4 py-3">{plan ? <StatusChip tone="brand"><span dir="ltr">{plan.name}</span></StatusChip> : <Unavailable />}</td>
                      <td className="px-4 py-3"><SubscriptionStatusBadge status={r.status} /></td>
                      <td className="px-4 py-3 text-ink-700">{r.nextRenewalDate ? fmtDate(r.nextRenewalDate) : <Unavailable />}</td>
                      <td className="px-4 py-3 text-ink-700"><UsagePair pair={r.usage?.teacherSeats} /></td>
                      <td className="px-4 py-3 text-ink-700"><UsagePair pair={r.usage?.activeStudents} /></td>
                      <td className="px-4 py-3"><PaymentChip state={r.paymentState} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
