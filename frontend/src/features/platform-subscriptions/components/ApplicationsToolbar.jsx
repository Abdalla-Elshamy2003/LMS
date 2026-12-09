import { CalendarDays, Inbox, Layers, MessageSquare, Search } from 'lucide-react'
import { fmtNum } from '../../../lib/format'
import { PLANS } from '../plans'
import { TABS, countEntries, reviewStatus, statusesPresent } from '../applications'

const TILES = [
  { key: 'all', label: 'كل الطلبات', icon: Inbox, tint: 'bg-brand-50 text-brand-600' },
  { key: 'applications', label: 'طلبات الاشتراك', icon: Layers, tint: 'bg-violet-50 text-violet-600' },
  { key: 'inquiries', label: 'استفسارات عامة', icon: MessageSquare, tint: 'bg-sky-50 text-sky-600' },
  { key: 'thisMonth', label: 'وصلت هذا الشهر', icon: CalendarDays, tint: 'bg-emerald-50 text-emerald-600' },
]

const chipClass = (active) => `chip border ${active ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'}`

/**
 * Counts, tabs, search and filters over the list the page already fetched. Every number is derived from the real
 * records; the status chips offer only statuses that actually occur, so nothing pending or paid is implied.
 */
export default function ApplicationsToolbar({ entries, filters, onChange }) {
  const counts = countEntries(entries)
  const statuses = statusesPresent(entries)
  const set = (patch) => onChange({ ...filters, ...patch })
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {TILES.map(({ key, label, icon: Icon, tint }) => (
          <div key={key} className="card p-5">
            <div className={`grid h-11 w-11 place-items-center rounded-2xl ${tint}`}><Icon size={20} aria-hidden="true" /></div>
            <p className="mt-3 text-2xl font-black text-ink-800">{fmtNum(counts[key])}</p>
            <p className="text-sm text-ink-400">{label}</p>
          </div>
        ))}
      </div>

      <div className="card flex flex-wrap items-center gap-2 p-4">
        <div role="tablist" aria-label="نوع الطلب" className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={filters.tab === t.key} onClick={() => set({ tab: t.key })} className={chipClass(filters.tab === t.key)}>
              {t.label} ({fmtNum(counts[t.key])})
            </button>
          ))}
        </div>
        {statuses.length > 0 && (
          <div className="flex flex-wrap gap-2 sm:mr-2 sm:border-r sm:border-ink-100 sm:pr-3">
            <button type="button" onClick={() => set({ status: '' })} className={chipClass(!filters.status)}>كل الحالات</button>
            {statuses.map((s) => (
              <button key={s} type="button" onClick={() => set({ status: s })} className={chipClass(filters.status === s)}>{reviewStatus(s).label}</button>
            ))}
          </div>
        )}
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <select aria-label="الخطة" className="input w-auto max-w-[200px] py-2 text-sm" value={filters.plan} onChange={(e) => set({ plan: e.target.value })}>
            <option value="">كل الخطط</option>
            {PLANS.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
          </select>
          <label className="relative block w-full sm:w-64">
            <span className="sr-only">ابحث بالاسم أو الإيميل أو الموبايل</span>
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input type="search" className="input py-2 pr-9 text-sm" placeholder="ابحث بالاسم أو الإيميل أو الموبايل" value={filters.q} onChange={(e) => set({ q: e.target.value })} />
          </label>
        </div>
      </div>
    </div>
  )
}
