import { useState } from 'react'
import { CheckCircle2, Download, FileClock, FileText, Info, Search, SearchX, ServerOff, XCircle } from 'lucide-react'
import { EmptyState, PageLoader } from '../../../components/ui'
import { fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'
import { BILLING_CAPABILITIES, INVOICE_FILTER_STATES, filterInvoices, invoicePeriods, periodLabel } from '../billing'
import { Unavailable } from './ApplicationPrimitives'
import PlatformInvoicesTable from './PlatformInvoicesTable'
import PlatformInvoiceDetails from './PlatformInvoiceDetails'

const isNum = (n) => typeof n === 'number' && Number.isFinite(n)
const TILES = [
  { key: 'confirmedThisMonthAmount', label: 'مؤكد هذا الشهر', money: true, icon: CheckCircle2, tint: 'bg-emerald-50 text-emerald-600' },
  { key: 'pendingAmount', count: 'pendingCount', label: 'بانتظار التحقق', money: true, icon: FileClock, tint: 'bg-amber-50 text-amber-600' },
  { key: 'rejectedAmount', count: 'rejectedCount', label: 'مرفوض', money: true, icon: XCircle, tint: 'bg-rose-50 text-rose-600' },
  { key: 'totalCount', label: 'فواتير الاشتراكات', hint: 'منذ الإطلاق', icon: FileText, tint: 'bg-brand-50 text-brand-600' },
]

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
      {error && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700">{error}</p>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TILES.map((t) => {
          const value = summary?.[t.key]
          const count = t.count ? summary?.[t.count] : null
          return (
            <div key={t.key} className="card p-5">
              <span className={`grid h-11 w-11 place-items-center rounded-2xl ${t.tint}`}><t.icon size={20} aria-hidden="true" /></span>
              <p className="mt-3 text-2xl font-black text-ink-800">{isNum(value) ? (t.money ? fmtPlanMoney(value) : value.toLocaleString('ar-EG')) : <Unavailable />}</p>
              <p className="text-sm font-bold text-ink-600">{t.label}</p>
              {t.count && <p className="text-xs text-ink-400">{isNum(count) ? `${count} فاتورة` : `عدد الفواتير ${UNAVAILABLE}`}</p>}
              {t.hint && <p className="text-xs text-ink-400">{t.hint}</p>}
            </div>
          )
        })}
      </div>

      <p className="flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
        <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>فواتير <b>إيجار المنصة الشهري</b> ورسوم الطلاب الإضافيين فقط. تحصيلات الطلاب وحصص 70/30 ليها شاشة تسويات منفصلة، وحسابات السنتر الصفّية (حضور وكتب) لا تظهر هنا.</span>
      </p>

      <div className="card flex flex-wrap items-center gap-2 p-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="حالة الدفع">
          {[{ value: '', label: 'الكل' }, ...INVOICE_FILTER_STATES].map((s) => (
            <button key={s.value || 'all'} type="button" disabled={unavailable} aria-pressed={filters.state === s.value} onClick={() => set('state')(s.value)}
              className={`chip border disabled:cursor-not-allowed disabled:opacity-50 ${filters.state === s.value ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-200 bg-white text-ink-600 hover:bg-ink-50'}`}>
              {s.label}
            </button>
          ))}
        </div>
        <select aria-label="فترة الفاتورة" className="input w-auto min-w-[150px]" value={filters.period} onChange={(e) => set('period')(e.target.value)} disabled={unavailable}>
          <option value="">كل الفترات</option>
          {periods.map((p) => <option key={p} value={p}>{periodLabel(p) || p}</option>)}
        </select>
        <label className="relative min-w-[180px] flex-1">
          <span className="sr-only">ابحث برقم الفاتورة أو العميل أو المرجع</span>
          <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input type="search" className="input pr-9" placeholder="رقم الفاتورة، العميل أو المرجع" value={filters.q} onChange={(e) => set('q')(e.target.value)} disabled={unavailable} />
        </label>
        <button type="button" className="btn-soft disabled:cursor-not-allowed disabled:opacity-50" disabled={!BILLING_CAPABILITIES.canExportInvoices} title={BILLING_CAPABILITIES.reason}>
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
