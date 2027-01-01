import { useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { AlertTriangle, Bell, Download, FilePlus2, FileSpreadsheet, Receipt, TrendingUp } from 'lucide-react'
import api from '../lib/api'
import { downloadCsv } from '../lib/csv'
import { useAction, useResource } from '../hooks/useResource'
import { StatTile } from '../components/ui'
import { INVOICE_STATUS, fmtMoney, fmtNum } from '../lib/format'
import { exportElementToPdf } from '../lib/pdf'
import FinancialReportPrint from '../components/reports/FinancialReportPrint'
import { ConfirmDialog, CourseSelect, DataTable, FilterBar, FilterChips, Notice, PendingButton } from '../features/_shared'
import { INVOICE_COLUMNS, INVOICE_STATUS_FILTERS, sumInvoices } from '../features/payments/invoiceColumns'
import InvoiceDetailModal from '../features/payments/InvoiceDetailModal'
import NewInvoiceModal from '../features/payments/NewInvoiceModal'
import { reminderResult } from '../features/payments/reminders'
import PageHero from '../components/shell/PageHero'

// The printable report is rendered off-screen, only while it is being exported, so html2canvas can capture it.
const OFFSCREEN = { position: 'fixed', top: 0, left: -10000, zIndex: -1 }
const CSV_HEADERS = ['الطالب', 'البيان', 'الإجمالي', 'الخصم', 'المدفوع', 'المتبقي', 'الحالة', 'ميعاد الاستحقاق']
const csvRow = (i) => [i.studentName, i.title, i.totalAmount, i.discount, i.paidAmount, i.remaining, INVOICE_STATUS[i.status]?.label || i.status, i.dueDate]

/** The school's own invoices: bill a student, take payments, remind families, and export what the filters show. */
export default function Payments() {
  const invoices = useResource('/payments/invoices')
  const courses = useResource('/courses', { initial: [] })
  const [courseFilter, setCourseFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [q, setQ] = useState('')
  const [notice, setNotice] = useState(null)
  const [asking, setAsking] = useState(false)
  const [creating, setCreating] = useState(false)
  const [opened, setOpened] = useState(null)
  const [printing, setPrinting] = useState(false)
  const printRef = useRef(null)

  const all = useMemo(() => invoices.data || [], [invoices.data])
  const isFiltered = Boolean(q.trim() || courseFilter || statusFilter)
  const filtered = useMemo(() => all.filter((i) => (!courseFilter || String(i.courseId) === courseFilter)
    && (!statusFilter || i.status === statusFilter) && (!q.trim() || `${i.studentName || ''} ${i.title || ''}`.includes(q.trim()))), [all, courseFilter, statusFilter, q])
  const totals = useMemo(() => sumInvoices(filtered), [filtered])
  const clear = () => { setQ(''); setCourseFilter(''); setStatusFilter('') }

  const reminders = useAction(() => api.post('/payments/run-reminders'), {
    onSuccess: (result) => { setAsking(false); setNotice(reminderResult(result)) },
  })
  const exportReport = useAction(async () => {
    flushSync(() => setPrinting(true))
    try { await exportElementToPdf(printRef.current, 'التقرير-المالي.pdf') } finally { setPrinting(false) }
  })
  const created = (invoice) => { setCreating(false); invoices.reload(); setNotice({ tone: 'success', text: `اتعملت فاتورة ${invoice.studentName}.` }); setOpened(invoice) }
  const voided = (amount) => { invoices.reload(); setNotice({ tone: 'success', text: `اتلغت دفعة ${fmtMoney(amount)}.` }) }
  const paid = (amount) => { invoices.reload(); setNotice({ tone: 'success', text: `اتسجلت دفعة ${fmtMoney(amount)}.` }) }

  return (
    <div className="space-y-4">
      {printing && <div style={OFFSCREEN} aria-hidden="true"><FinancialReportPrint ref={printRef} invoices={filtered} /></div>}

      <PageHero actions={(
        <>
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}><FilePlus2 size={16} aria-hidden="true" />فاتورة جديدة</button>
          <button type="button" className="btn-soft" onClick={() => { reminders.clearError(); setAsking(true) }}><Bell size={16} aria-hidden="true" />إرسال تذكيرات الأقساط</button>
          <button type="button" className="btn-ghost" disabled={!filtered.length} onClick={() => downloadCsv('الفواتير.csv', CSV_HEADERS, filtered.map(csvRow))}><FileSpreadsheet size={16} aria-hidden="true" />Excel</button>
          <PendingButton type="button" className="btn-ghost" icon={Download} pending={exportReport.pending} disabled={!filtered.length} onClick={() => exportReport.run()}>PDF</PendingButton>
        </>
      )} />
      <Notice tone={notice?.tone}>{notice?.text}</Notice>
      <Notice tone="danger">{exportReport.error}</Notice>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile label={isFiltered ? 'المحصّل من المعروض' : 'إجمالي المحصّل'} value={totals.collected} format={fmtMoney} icon={TrendingUp} tone="success" />
        <StatTile label={isFiltered ? 'المتبقي من المعروض' : 'إجمالي المتأخرات'} value={totals.outstanding} format={fmtMoney} icon={AlertTriangle} tone="danger" />
      </div>

      <FilterBar search={{ value: q, onChange: setQ, placeholder: 'ابحث باسم الطالب أو البيان', label: 'بحث في الفواتير' }}
        count={invoices.data ? `${fmtNum(filtered.length)} فاتورة` : null} active={isFiltered} onClear={clear}>
        <CourseSelect courses={courses.data} value={courseFilter} onChange={setCourseFilter} allLabel="كل الكورسات" hideLabel className="min-w-[200px]" />
        <FilterChips label="حالة الفاتورة" value={statusFilter} onChange={setStatusFilter} options={INVOICE_STATUS_FILTERS} />
      </FilterBar>

      <DataTable caption="الفواتير" columns={INVOICE_COLUMNS} rows={filtered} loading={invoices.loading}
        error={invoices.error} onRetry={invoices.reload} topic={isFiltered ? 'search' : 'payments'}
        actionsLabel={(i) => `خيارات فاتورة ${i.studentName}`}
        rowActions={(i) => [{ label: Number(i.remaining) > 0 ? 'التفاصيل وتسجيل دفعة' : 'التفاصيل', icon: Receipt, onClick: () => setOpened(i) }]}
        empty={isFiltered
          ? { title: 'لا توجد فواتير بهذه المواصفات', hint: 'جرّب كلمة بحث أخرى أو امسح الفلاتر.', action: <button type="button" className="btn-soft" onClick={clear}>مسح الفلاتر</button> }
          : { title: 'لسه مفيش فواتير', hint: 'اعمل أول فاتورة لطالب، دفعة واحدة أو أقساط.', action: <button type="button" className="btn-primary" onClick={() => setCreating(true)}>فاتورة جديدة</button> }} />

      {asking && (
        <ConfirmDialog title="تبعت تذكيرات الأقساط؟" confirmLabel="ابعت التذكيرات" tone="brand" pending={reminders.pending} error={reminders.error}
          onConfirm={() => reminders.run()} onClose={() => setAsking(false)}>
          <p>هيوصل تذكير لأهل كل طالب عليه قسط متأخر أو ميعاده خلال أسبوع. اللي اتبعتله من أقل من ٣ أيام مش هيوصله تاني.</p>
        </ConfirmDialog>
      )}
      {creating && <NewInvoiceModal courses={courses.data} onClose={() => setCreating(false)} onSaved={created} />}
      {opened && <InvoiceDetailModal invoice={opened} onClose={() => setOpened(null)} onPaid={paid} onVoided={voided} />}
    </div>
  )
}
