import { useState } from 'react'
import { CheckCircle2, Download, FileClock, FileText, Search, SearchX, ServerOff, XCircle } from 'lucide-react'
import { EmptyState, PageLoader, StatTile } from '../../../components/ui'
import { Notice } from '../../_shared'
import { fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'
import { BILLING_CAPABILITIES, INVOICE_FILTER_STATES, filterInvoices, invoicePeriods, periodLabel } from '../billing'
import { Unavailable } from './ApplicationPrimitives'
import PlatformInvoicesTable from './PlatformInvoicesTable'
import PlatformInvoiceDetails from './PlatformInvoiceDetails'

const isNum = (n) => typeof n === 'number' && Number.isFinite(n)
const TILES = [
  { key: 'confirmedThisMonthAmount', label: 'مؤكد هذا الشهر', money: true, icon: CheckCircle2, tone: 'success' },
  { key: 'pendingAmount', count: 'pendingCount', label: 'بانتظار التحقق', money: true, icon: FileClock, tone: 'sun' },
  { key: 'rejectedAmount', count: 'rejectedCount', label: 'مرفوض', money: true, icon: XCircle, tone: 'danger' },
  { key: 'totalCount', label: 'فواتير الاشتراكات', hint: 'منذ الإطلاق', icon: FileText, tone: 'brand' },
]

/** The state filter as pressed pills, in the shared FilterChips look; it is disabled while the list is unavailable. */
const pillClass = (on) => `inline-flex min-h-[36px] items-center rounded-full border px-3.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-ink-400 hover:bg-ink-50'}`

/** A server figure as given, or the unavailable word. Nothing is added up from the rows. */
const tileValue = (value, money) => (isNum(value) ? (money ? fmtPlanMoney(value) : value.toLocaleString('ar-EG')) : <Unavailable />)

/** The tile's second line: the server's invoice count for that state, or the tile's fixed hint. */
const tileHint = (t, summary) => {
  if (!t.count) return t.hint
  const count = summary?.[t.count]
  return isNum(count) ? `${count} فاتورة` : `عدد الفواتير ${UNAVAILABLE}`
}

/**
 * The Control Center tab «فواتير الاشتراكات» (design 16), SUPER_ADMIN only: every owner's platform rental invoices.
 * `summary` and `invoices` are the future admin billing endpoints' responses (null today → "غير متاح"). Totals come
 * from the server's summary only; nothing is added up from the rows. Excel export stays disabled.
 */
export default function PlatformBillingAdmin({ summary = null, invoices = null, loading = false, error = '' }) {
  const [filters, setFilters] = useState({ state: '', period: '', q: '' })
  const [open, setOpen] = useState(null)
  if (loading) return <PageLoader />
  const unavailable = !Array.isArray(invoices)
  const rows = filterInvoices(invoices, filters)
  const periods = invoicePeriods(invoices) || []
  const set = (key) => (value) => setFilters({ ...filters, [key]: value })

  return (
    <div className="space-y-5">
      <Notice tone="danger">{error}</Notice>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TILES.map((t) => (
          <StatTile key={t.key} label={t.label} value={tileValue(summary?.[t.key], t.money)} icon={t.icon} tone={t.tone} hint={tileHint(t, summary)} />
        ))}
      </div>

      <Notice tone="info">
        <span className="font-normal">فواتير <b>إيجار المنصة الشهري</b> ورسوم الطلاب الإضافيين فقط. تحصيلات الطلاب وحصص 70/30 ليها شاشة تسويات منفصلة، وحسابات السنتر الصفّية (حضور وكتب) لا تظهر هنا.</span>
      </Notice>

      <div role="search" className="flex flex-wrap items-end gap-3">
        <label className="relative min-w-[200px] flex-1 sm:max-w-sm">
          <span className="sr-only">ابحث برقم الفاتورة أو العميل أو المرجع</span>
          <Search size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input type="search" className="input ps-11" placeholder="رقم الفاتورة، العميل أو المرجع" value={filters.q} onChange={(e) => set('q')(e.target.value)} disabled={unavailable} />
        </label>
        <select aria-label="فترة الفاتورة" className="input w-auto min-w-[150px]" value={filters.period} onChange={(e) => set('period')(e.target.value)} disabled={unavailable}>
          <option value="">كل الفترات</option>
          {periods.map((p) => <option key={p} value={p}>{periodLabel(p) || p}</option>)}
        </select>
        <div className="flex flex-wrap gap-2" role="group" aria-label="حالة الدفع">
          {[{ value: '', label: 'الكل' }, ...INVOICE_FILTER_STATES].map((s) => (
            <button key={s.value || 'all'} type="button" disabled={unavailable} aria-pressed={filters.state === s.value} onClick={() => set('state')(s.value)}
              className={pillClass(filters.state === s.value)}>
              {s.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn-soft ms-auto disabled:cursor-not-allowed" disabled={!BILLING_CAPABILITIES.canExportInvoices} title={BILLING_CAPABILITIES.reason}>
          <Download size={16} aria-hidden="true" /> Excel
        </button>
      </div>

      <div className="card overflow-hidden">
        {unavailable ? (
          <EmptyState icon={ServerOff} title={`فواتير الاشتراكات ${UNAVAILABLE}`} hint="ستظهر فواتير المدرسين والسناتر هنا بعد ربط الواجهة الخلفية. لا تُعرض أي أرقام تقديرية." />
        ) : invoices.length === 0 ? (
          <EmptyState icon={SearchX} title="لا توجد فواتير بعد" />
        ) : rows.length === 0 ? (
          <EmptyState icon={SearchX} title="لا توجد نتائج مطابقة" hint="جرّب تغيير الحالة أو الفترة أو البحث." />
        ) : (
          <PlatformInvoicesTable invoices={rows} showOwner onOpen={setOpen} />
        )}
      </div>
      <PlatformInvoiceDetails invoice={open} onClose={() => setOpen(null)} showOwner />
    </div>
  )
}
