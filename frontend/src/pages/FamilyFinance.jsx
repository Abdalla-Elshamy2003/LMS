import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Wallet, CheckCircle2, AlertTriangle, LifeBuoy } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { EmptyState, ProgressBar, Resource, SkeletonList, StatTile, Tag } from '../components/ui'
import DataTable from '../features/_shared/DataTable'
import { fmtMoney, fmtDate } from '../lib/format'
import PageHero from '../components/shell/PageHero'

const STATUS = {
  PAID: { label: 'مدفوعة', tone: 'success' },
  PARTIAL: { label: 'مدفوعة جزئياً', tone: 'warning' },
  PENDING: { label: 'مستحقة', tone: 'danger' },
}

const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key] || 0), 0)
const paidPercent = (child) => (child.total ? (Number(child.paid) / Number(child.total)) * 100 : 0)

const INVOICE_COLUMNS = [
  { key: 'title', header: 'الفاتورة', primary: true, cell: (i) => <span className="font-bold text-ink-900">{i.title}</span> },
  { key: 'dueDate', header: 'الاستحقاق', cell: (i) => fmtDate(i.dueDate) },
  { key: 'remaining', header: 'المتبقي', cell: (i) => <b className="text-ink-900">{fmtMoney(i.remaining)}</b> },
  { key: 'status', header: 'الحالة', cell: (i) => { const st = STATUS[i.status] || STATUS.PENDING; return <Tag tone={st.tone}>{st.label}</Tag> } },
]

function ChildInvoices({ child }) {
  const pct = paidPercent(child)
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="section-title">{child.studentName}</h2>
          <p className="mt-0.5 text-sm text-ink-500">{child.invoices.length} فاتورة</p>
        </div>
        <div className="w-full sm:w-48">
          <div className="mb-1 flex justify-between text-xs text-ink-600"><span>نسبة السداد</span><span>{Math.round(pct)}٪</span></div>
          <ProgressBar value={pct} label={`نسبة سداد ${child.studentName}`} />
        </div>
      </div>
      <DataTable caption={`فواتير ${child.studentName}`} columns={INVOICE_COLUMNS} rows={child.invoices} topic="payments"
        empty={{ title: 'لا توجد فواتير مسجلة' }} maxHeight={null} />
    </section>
  )
}

export default function FamilyFinance() {
  const finance = useResource('/family/finance')
  const [picked, setPicked] = useState('')

  return (
    <div className="space-y-6">
      <PageHero title="مصروفات الأبناء والأقساط في مكان واحد"
        description="راجع كل فاتورة، المبلغ المدفوع والمتبقي وتاريخ الاستحقاق، وتواصل مع الإدارة مباشرة عند وجود استفسار."
        actions={<Link to="/app/support" className="btn-soft"><LifeBuoy size={16} aria-hidden="true" />استفسار مالي</Link>} />
      <Resource resource={finance} skeleton={<SkeletonList rows={3} className="h-24" />}>
        {(rows) => <FinanceBody rows={rows} picked={picked} onPick={setPicked} />}
      </Resource>
    </div>
  )
}

function FinanceBody({ rows, picked, onPick }) {
  // With a single child the filter starts on that child, as there is nothing else to show.
  const studentId = picked || (rows.length === 1 ? String(rows[0].studentId) : '')
  const visible = useMemo(() => rows.filter((c) => !studentId || String(c.studentId) === studentId), [rows, studentId])

  return (
    <>
      <select aria-label="اختر الطالب" className="input sm:max-w-xs" value={studentId} onChange={(e) => onPick(e.target.value)}>
        <option value="">كل الأبناء</option>
        {rows.map((c) => <option key={c.studentId} value={c.studentId}>{c.studentName}</option>)}
      </select>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile icon={Wallet} label="إجمالي الرسوم" value={sum(visible, 'total')} format={fmtMoney} />
        <StatTile icon={CheckCircle2} tone="success" label="تم دفعه" value={sum(visible, 'paid')} format={fmtMoney} />
        <StatTile icon={AlertTriangle} tone="danger" label="المتبقي" value={sum(visible, 'remaining')} format={fmtMoney} />
      </div>
      {!visible.some((c) => c.invoices.length)
        ? <div className="card"><EmptyState topic="payments" title="لا توجد فواتير مسجلة" hint="أي رسوم أو أقساط جديدة ستظهر هنا تلقائياً." /></div>
        : visible.map((child) => <ChildInvoices key={child.studentId} child={child} />)}
    </>
  )
}
