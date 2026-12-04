import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Wallet, CheckCircle2, AlertTriangle, ReceiptText, LifeBuoy } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { EmptyState, PageHeader, ProgressBar, Resource, Section, SkeletonList, StatTile, Tag } from '../components/ui'
import { fmtMoney, fmtDate } from '../lib/format'

const STATUS = {
  PAID: { label: 'مدفوعة', tone: 'success' },
  PARTIAL: { label: 'مدفوعة جزئياً', tone: 'warning' },
  PENDING: { label: 'مستحقة', tone: 'danger' },
}

const sum = (rows, key) => rows.reduce((total, row) => total + Number(row[key] || 0), 0)
const paidPercent = (child) => (child.total ? (Number(child.paid) / Number(child.total)) * 100 : 0)

function ChildInvoices({ child }) {
  const pct = paidPercent(child)
  return (
    <Section title={child.studentName} description={`${child.invoices.length} فاتورة`}
      action={(
        <div className="w-full sm:w-48">
          <div className="mb-1 flex justify-between text-xs text-ink-600"><span>نسبة السداد</span><span>{Math.round(pct)}٪</span></div>
          <ProgressBar value={pct} label={`نسبة سداد ${child.studentName}`} />
        </div>
      )}>
      <ul className="divide-y divide-ink-100">
        {child.invoices.map((invoice) => {
          const status = STATUS[invoice.status] || STATUS.PENDING
          return (
            <li key={invoice.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
              <ReceiptText size={20} className="shrink-0 text-mint-700" aria-hidden="true" />
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-sm font-bold text-ink-900">{invoice.title}</p>
                <p className="mt-0.5 text-xs text-ink-500">الاستحقاق: {fmtDate(invoice.dueDate)}</p>
              </div>
              <div className="flex items-center gap-3">
                <p className="text-sm font-bold text-ink-900">{fmtMoney(invoice.remaining)} متبقي</p>
                <Tag tone={status.tone}>{status.label}</Tag>
              </div>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}

export default function FamilyFinance() {
  const finance = useResource('/family/finance')
  const [picked, setPicked] = useState('')

  return (
    <div className="space-y-6">
      <PageHeader title="مصروفات الأبناء والأقساط في مكان واحد"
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
        ? <div className="card"><EmptyState icon={ReceiptText} title="لا توجد فواتير مسجلة" hint="أي رسوم أو أقساط جديدة ستظهر هنا تلقائياً." /></div>
        : visible.map((child) => <ChildInvoices key={child.studentId} child={child} />)}
    </>
  )
}
