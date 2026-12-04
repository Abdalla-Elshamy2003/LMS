import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Bell, Download, TrendingUp } from 'lucide-react'
import api from '../lib/api'
import { useAction, useResource } from '../hooks/useResource'
import { StatTile } from '../components/ui'
import { fmtMoney, fmtNum } from '../lib/format'
import { exportElementToPdf } from '../lib/pdf'
import FinancialReportPrint from '../components/reports/FinancialReportPrint'
import { DataTable, FilterBar, FilterChips, FilterSelect, Notice, PendingButton } from '../features/_shared'
import { INVOICE_COLUMNS, INVOICE_STATUS_FILTERS, sumInvoices } from '../features/payments/invoiceColumns'
import PageHero from '../components/shell/PageHero'

const NOTICE_MS = 4000
// The printable report is rendered off-screen so html2canvas can capture it without it ever showing.
const OFFSCREEN = { position: 'fixed', top: 0, left: -10000, zIndex: -1 }
const sendReminders = () => api.post('/payments/run-reminders')

export default function Payments() {
  const invoices = useResource('/payments/invoices')
  const courses = useResource('/courses', { initial: [] })
  const [courseFilter, setCourseFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [q, setQ] = useState('')
  const [sent, setSent] = useState('')
  const printRef = useRef(null)

  const all = invoices.data || []
  const totals = useMemo(() => sumInvoices(all), [all])
  const filtered = all.filter((i) => (!courseFilter || String(i.courseId) === courseFilter)
    && (!statusFilter || i.status === statusFilter) && (!q || (i.studentName || '').includes(q)))
  const courseOptions = useMemo(
    () => [{ value: '', label: 'كل الكورسات' }, ...(courses.data || []).map((c) => ({ value: String(c.id), label: c.title }))],
    [courses.data],
  )
  const isFiltered = Boolean(q || courseFilter || statusFilter)
  const clear = () => { setQ(''); setCourseFilter(''); setStatusFilter('') }

  const reminders = useAction(sendReminders, {
    onSuccess: (count) => { setSent(`تم إرسال ${fmtNum(count)} تذكير بالأقساط المستحقة`); invoices.reload() },
  })
  useEffect(() => {
    if (!sent) return undefined
    const t = setTimeout(() => setSent(''), NOTICE_MS)
    return () => clearTimeout(t)
  }, [sent])
  const exportReport = useAction(() => exportElementToPdf(printRef.current, 'التقرير-المالي.pdf'))

  return (
    <div className="space-y-4">
      {invoices.data && <div style={OFFSCREEN} aria-hidden="true"><FinancialReportPrint ref={printRef} invoices={all} /></div>}

      <PageHero actions={(
        <>
          <PendingButton type="button" icon={Bell} pending={reminders.pending} onClick={() => reminders.run()}>إرسال تذكيرات الأقساط</PendingButton>
          <PendingButton type="button" className="btn-soft" icon={Download} pending={exportReport.pending} disabled={!invoices.data} onClick={() => exportReport.run()}>
            تصدير التقرير المالي PDF
          </PendingButton>
        </>
      )} />
      <Notice tone="success">{sent}</Notice>
      <Notice tone="danger">{reminders.error || exportReport.error}</Notice>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatTile label="إجمالي المحصّل" value={totals.collected} format={fmtMoney} icon={TrendingUp} tone="success" />
        <StatTile label="إجمالي المتأخرات" value={totals.outstanding} format={fmtMoney} icon={AlertTriangle} tone="danger" />
      </div>

      <FilterBar search={{ value: q, onChange: setQ, placeholder: 'ابحث باسم الطالب', label: 'بحث في الفواتير' }}
        count={invoices.data ? `${fmtNum(filtered.length)} فاتورة` : null} active={isFiltered} onClear={clear}>
        <FilterSelect label="الكورس" value={courseFilter} onChange={setCourseFilter} options={courseOptions} />
        <FilterChips label="حالة الفاتورة" value={statusFilter} onChange={setStatusFilter} options={INVOICE_STATUS_FILTERS} />
      </FilterBar>

      <DataTable caption="الفواتير" columns={INVOICE_COLUMNS} rows={filtered} loading={invoices.loading}
        error={invoices.error} onRetry={invoices.reload} topic={isFiltered ? 'search' : 'payments'}
        empty={isFiltered
          ? { title: 'لا توجد فواتير بهذه المواصفات', hint: 'جرّب كلمة بحث أخرى أو امسح الفلاتر.', action: <button type="button" className="btn-soft" onClick={clear}>مسح الفلاتر</button> }
          : { title: 'لا توجد فواتير', hint: 'الفواتير تظهر هنا فور تسجيل اشتراك أو قسط لطالب.' }} />
    </div>
  )
}
