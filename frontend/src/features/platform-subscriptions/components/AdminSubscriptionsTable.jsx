import { Search, SearchX, ServerOff, X } from 'lucide-react'
import { EmptyState } from '../../../components/ui'
import { fmtDate } from '../../../lib/format'
import { findPlan } from '../plans'
import { UNAVAILABLE } from '../applications'
import { DEFAULT_ADMIN_FILTERS, filterOptions, ownerType } from '../adminSubscriptions'
import { StatusChip, Unavailable } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'
import InvoiceStateBadge from './InvoiceStateBadge'

const SELECTS = [
  ['status', 'كل الحالات'],
  ['plan', 'كل الخطط'],
  ['ownerType', 'مدرس / سنتر'],
  ['payment', 'حالة الدفع'],
]

const HEADERS = ['العميل', 'الخطة', 'الحالة', 'التجديد القادم', 'مدرسين', 'طلاب', 'الدفع']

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
 * The filter row follows the shared FilterBar layout, and the table the DataTable look; both stay hand-built here
 * because the controls must be disabled while the list is unavailable and rows are selectable (with the selected
 * row highlighted), which those components do not offer.
 */
export default function AdminSubscriptionsTable({ allRows, rows, filters, onFilters, selectedId, onSelect, plans = [] }) {
  const unavailable = !Array.isArray(allRows)
  const options = filterOptions(plans)
  const set = (key) => (e) => onFilters({ ...filters, [key]: e.target.value })
  const filtered = JSON.stringify(filters) !== JSON.stringify(DEFAULT_ADMIN_FILTERS)
  return (
    <div className="min-w-0 space-y-4">
      <div role="search" className="flex flex-wrap items-end gap-3">
        <label className="relative min-w-[200px] flex-1 sm:max-w-sm">
          <span className="sr-only">ابحث باسم العميل</span>
          <Search size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input type="search" className="input ps-11" placeholder="ابحث باسم العميل" value={filters.q} onChange={set('q')} disabled={unavailable} />
        </label>
        {SELECTS.map(([key, all]) => (
          <select key={key} aria-label={all} className="input w-auto min-w-[140px]" value={filters[key]} onChange={set(key)} disabled={unavailable}>
            <option value="">{all}</option>
            {options[key].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        {!unavailable && filtered && (
          <button type="button" className="btn-ghost btn-sm ms-auto" onClick={() => onFilters(DEFAULT_ADMIN_FILTERS)}><X size={14} aria-hidden="true" />مسح الفلاتر</button>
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
          <div className="max-h-[70vh] overflow-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <caption className="sr-only">اشتراكات المدرسين والسناتر</caption>
              <thead>
                <tr>
                  {HEADERS.map((h) => (
                    <th key={h} scope="col" className="sticky top-0 z-10 whitespace-nowrap border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-start text-xs font-semibold text-ink-600">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {rows.map((r) => {
                  const plan = findPlan(plans, r.planKey)
                  const selected = r.id === selectedId
                  return (
                    <tr key={r.id} className={`cursor-pointer transition-colors hover:bg-brand-50/40 ${selected ? 'bg-brand-50' : ''}`} onClick={() => onSelect(r.id)}>
                      <td className="px-4 py-3">
                        <button type="button" className="text-start font-semibold text-ink-900 hover:text-brand-700" aria-pressed={selected} onClick={(e) => { e.stopPropagation(); onSelect(r.id) }}>
                          {r.ownerName || UNAVAILABLE}
                        </button>
                        <p className="text-xs text-ink-500">{ownerType(r.ownerType)?.label || UNAVAILABLE}</p>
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
