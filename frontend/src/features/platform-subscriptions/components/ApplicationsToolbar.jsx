import { CalendarDays, Inbox, Layers, MessageSquare } from 'lucide-react'
import { StatTile } from '../../../components/ui'
import { FilterBar, FilterChips, FilterSelect } from '../../_shared'
import { fmtNum } from '../../../lib/format'
import { PLANS } from '../plans'
import { TABS, countEntries, reviewStatus, statusesPresent } from '../applications'

const TILES = [
  { key: 'all', label: 'كل الطلبات', icon: Inbox, tone: 'brand' },
  { key: 'applications', label: 'طلبات الاشتراك', icon: Layers, tone: 'grape' },
  { key: 'inquiries', label: 'استفسارات عامة', icon: MessageSquare, tone: 'mint' },
  { key: 'thisMonth', label: 'وصلت هذا الشهر', icon: CalendarDays, tone: 'success' },
]

const PLAN_OPTIONS = [{ value: '', label: 'كل الخطط' }, ...PLANS.map((p) => ({ value: p.key, label: p.name }))]

/**
 * Counts, tabs, search and filters over the list the page already fetched. Every number is derived from the real
 * records; the status chips offer only statuses that actually occur, so nothing pending or paid is implied.
 */
export default function ApplicationsToolbar({ entries, filters, onChange }) {
  const counts = countEntries(entries)
  const statuses = statusesPresent(entries)
  const set = (patch) => onChange({ ...filters, ...patch })
  const tabOptions = TABS.map((t) => ({ value: t.key, label: `${t.label} (${fmtNum(counts[t.key])})` }))
  const statusOptions = [{ value: '', label: 'كل الحالات' }, ...statuses.map((s) => ({ value: s, label: reviewStatus(s).label }))]
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {TILES.map(({ key, label, icon, tone }) => (
          <StatTile key={key} label={label} value={counts[key]} format={fmtNum} icon={icon} tone={tone} />
        ))}
      </div>

      <FilterBar search={{ value: filters.q, onChange: (q) => set({ q }), label: 'ابحث بالاسم أو الإيميل أو الموبايل', placeholder: 'ابحث بالاسم أو الإيميل أو الموبايل' }}>
        <FilterSelect label="الخطة" value={filters.plan} onChange={(plan) => set({ plan })} options={PLAN_OPTIONS} />
        <FilterChips label="نوع الطلب" value={filters.tab} onChange={(tab) => set({ tab })} options={tabOptions} />
        {statuses.length > 0 && (
          <FilterChips label="حالة الطلب" value={filters.status} onChange={(status) => set({ status })} options={statusOptions} />
        )}
      </FilterBar>
    </div>
  )
}
