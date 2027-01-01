import { useState } from 'react'
import { CheckCircle2, Download, FileClock, FileText, SearchX, XCircle } from 'lucide-react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import { EmptyState, ErrorState, PageLoader, StatTile } from '../../../components/ui'
import { FilterBar, FilterChips, FilterSelect, Notice, Pagination, PendingButton, useDebounced } from '../../_shared'
import ReasonDialog from '../../payments/ReasonDialog'
import { downloadCsv } from '../../../lib/csv'
import { fmtNum } from '../../../lib/format'
import { findPlan, fmtPlanMoney } from '../plans'
import { usePlatformPlans } from '../usePlatformPlans'
import { INVOICE_FILTER_STATES, INVOICE_PAGE, invoiceKind, invoiceParams, paymentMethod, periodLabel } from '../billing'
import { INVOICE_STATES } from '../subscription'
import { Unavailable } from './ApplicationPrimitives'
import ConfirmTransferDialog from './ConfirmTransferDialog'
import PlatformInvoicesTable from './PlatformInvoicesTable'
import PlatformInvoiceDetails from './PlatformInvoiceDetails'

const isNum = (n) => typeof n === 'number' && Number.isFinite(n)
const TILES = [
  { key: 'pendingAmount', count: 'pendingCount', label: 'مستني مراجعة', money: true, icon: FileClock, tone: 'sun' },
  { key: 'confirmedThisMonthAmount', label: 'اتأكد الشهر ده', money: true, icon: CheckCircle2, tone: 'success' },
  { key: 'rejectedAmount', count: 'rejectedCount', label: 'مرفوض', money: true, icon: XCircle, tone: 'danger' },
  { key: 'totalCount', label: 'كل الفواتير', icon: FileText, tone: 'brand' },
]
const STATE_OPTIONS = [{ value: '', label: 'الكل' }, ...INVOICE_FILTER_STATES]
const NO_FILTERS = { state: '', period: '', page: 0 }
const CSV_HEADERS = ['رقم الفاتورة', 'العميل', 'من', 'لحد', 'الخطة', 'النوع', 'رسوم الخطة', 'طلاب إضافيين', 'الإجمالي', 'الطريقة', 'رقم العملية', 'الحالة']
const CSV_PAGE = 100

/** Everything that matches the filters, not just the page on screen. */
async function exportInvoices(params, plans) {
  const rows = []
  for (let page = 0, total = 1; page * CSV_PAGE < total; page++) {
    const { data } = await api.get('/admin/platform-invoices', { params: { ...params, page, size: CSV_PAGE } })
    total = data.total
    rows.push(...data.items)
  }
  downloadCsv('droos-platform-invoices.csv', CSV_HEADERS, rows.map((i) => [i.number, i.owner?.name, i.periodStart, i.periodEnd, findPlan(plans, i.planKey)?.name || i.planKey,
    invoiceKind(i.kind)?.label, i.baseAmount, i.extraStudentsCharge, i.total, paymentMethod(i.paymentMethod)?.label, i.reference, INVOICE_STATES[i.paymentState]?.label]))
}

/** The Control Center tab «فواتير الاشتراكات» (design 16), SUPER_ADMIN only: every owner's platform rental invoices, those waiting first. */
export default function PlatformBillingAdmin({ say, fail }) {
  const plans = usePlatformPlans({ signedIn: true }).data || []
  const [filters, setFilters] = useState(NO_FILTERS)
  const [typed, setTyped] = useState('')
  const q = useDebounced(typed.trim(), 350)
  const params = invoiceParams({ ...filters, q })
  const summary = useResource('/admin/platform-invoices/summary')
  const list = useResource('/admin/platform-invoices', { params })
  const [open, setOpen] = useState(null)
  const [dialog, setDialog] = useState('')
  const decide = useAction((action, body) => api.post(`/admin/platform-invoices/${open.id}/${action}`, body), {
    onSuccess: () => { say(dialog === 'confirm' ? 'الدفعة اتأكدت والاشتراك اتجدد.' : 'الدفعة اترفضت والعميل وصله السبب.'); setDialog(''); setOpen(null); summary.reload(); list.reload() },
  })
  const download = useAction(() => exportInvoices(params, plans).catch((e) => { fail(e, 'الملف ماتحمّلش. جرّب تاني.'); throw e }))
  const set = (patch) => setFilters((f) => ({ ...f, page: 0, ...patch }))
  const ask = (name) => { decide.clearError(); setDialog(name) }
  const shared = { pending: decide.pending, error: decide.error, onClose: () => setDialog('') }
  const data = list.data
  const filtered = Boolean(filters.state || filters.period || typed)
  const waiting = open?.paymentState === 'PENDING_REVIEW'

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TILES.map((t) => {
          const value = summary.data?.[t.key], count = summary.data?.[t.count]
          return <StatTile key={t.key} label={t.label} value={isNum(value) ? (t.money ? fmtPlanMoney(value) : fmtNum(value)) : <Unavailable />} icon={t.icon} tone={t.tone} hint={isNum(count) ? `${fmtNum(count)} فاتورة` : undefined} />
        })}
      </div>
      <Notice tone="info"><span className="font-normal">دي فواتير <b>إيجار المنصة</b> بس. فلوس الطلاب في «المدفوعات»، ونصيب المدرسين والسناتر منها في «التسويات».</span></Notice>

      <FilterBar search={{ value: typed, onChange: (v) => { setTyped(v); set({}) }, label: 'ابحث في الفواتير', placeholder: 'رقم الفاتورة أو العميل أو رقم العملية' }}
        active={filtered} onClear={() => { setTyped(''); setFilters(NO_FILTERS) }}
        actions={data?.total > 0 && <PendingButton type="button" pending={download.pending} icon={Download} className="btn-soft btn-sm" onClick={() => download.run()}>نزّل ملف Excel</PendingButton>}>
        <FilterSelect label="فترة الفاتورة" value={filters.period} onChange={(period) => set({ period })} options={[{ value: '', label: 'كل الفترات' }, ...(data?.periods || []).map((p) => ({ value: p, label: periodLabel(p) || p }))]} />
        <FilterChips label="حالة الدفع" value={filters.state} onChange={(state) => set({ state })} options={STATE_OPTIONS} />
      </FilterBar>

      {/* A failed refresh must not leave the previous filter's rows on screen as if they matched. */}
      {list.error ? <div className="card"><ErrorState message={list.error} onRetry={list.reload} /></div> : !data ? <PageLoader /> : (
        <>
          <div className={`card overflow-hidden ${list.loading ? 'opacity-60' : ''}`} aria-busy={list.loading}>
            {data.items.length === 0
              ? <EmptyState icon={SearchX} title={filtered ? 'مفيش فواتير مطابقة' : 'لسه مفيش فواتير'} hint={filtered ? 'غيّر الحالة أو الفترة أو البحث.' : 'أول ما عميل يدفع إيجار المنصة فاتورته هتظهر هنا.'} />
              : <PlatformInvoicesTable invoices={data.items} plans={plans} showOwner onOpen={setOpen} />}
          </div>
          {data.total > INVOICE_PAGE && <Pagination page={data.page} totalPages={Math.ceil(data.total / data.size)} onChange={(page) => setFilters((f) => ({ ...f, page }))} summary={`${fmtNum(data.total)} فاتورة`} />}
        </>
      )}
      <PlatformInvoiceDetails invoice={dialog ? null : open} onClose={() => setOpen(null)} showOwner plans={plans}
        actions={waiting && (
          <>
            <button type="button" className="btn-primary" onClick={() => ask('confirm')}><CheckCircle2 size={16} aria-hidden="true" /> أكّد الدفع</button>
            <button type="button" className="btn-ghost text-rose-700" onClick={() => ask('reject')}><XCircle size={16} aria-hidden="true" /> ارفض الدفعة</button>
          </>
        )} />
      {dialog === 'confirm' && (
        <ConfirmTransferDialog {...shared} title={`دفعة ${open.owner?.name}`} required={open.total} initial={{ reference: open.reference, method: open.paymentMethod, amount: open.claimedAmount ?? open.total }}
          effect="الاشتراك هيتجدد شهر، والعميل هيوصله إشعار." onConfirm={(body) => decide.run('confirm', body)} />
      )}
      {dialog === 'reject' && (
        <ReasonDialog {...shared} title={`ترفض دفعة ${open.owner?.name}؟`} label="السبب (هيوصل للعميل)" missing="اكتب السبب عشان العميل يصلّحه." confirmLabel="ارفض وبلّغ العميل"
          suggestion="المبلغ ما وصلش أو رقم العملية مش صحيح" onConfirm={(reason) => decide.run('reject', { reason })} />
      )}
    </div>
  )
}
