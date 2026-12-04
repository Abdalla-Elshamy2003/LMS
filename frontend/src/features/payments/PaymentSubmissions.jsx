import { useState } from 'react'
import { CheckCircle2, Image as ImageIcon, Wallet, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum, timeAgo } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import PaymentIcon, { METHOD_META } from '../../components/payments/PaymentIcon'
import { monthsLabel } from '../../lib/subscriptions'
import { DataTable, FilterBar, FilterChips, Ltr, Notice, PendingButton } from '../_shared'
import ReceiptModal from './ReceiptModal'
import { money } from './invoices'

const TABS = [
  { value: 'SUBMITTED', label: 'مستني المراجعة' },
  { value: 'APPROVED', label: 'اتقبل' },
  { value: 'REJECTED', label: 'اترفض' },
]
const STATUS = {
  SUBMITTED: { label: 'مستني المراجعة', tone: 'warning' },
  APPROVED: { label: 'اتقبل', tone: 'success' },
  REJECTED: { label: 'اترفض', tone: 'danger' },
}
const EMPTY = {
  SUBMITTED: { icon: Wallet, title: 'مفيش مدفوعات مستنية مراجعة', hint: 'أول ما طالب يبعت إيصال تحويل هيظهر هنا عشان تأكّده أو ترفضه.' },
  OTHER: { icon: Wallet, title: 'مفيش حاجة هنا لسه' },
}

const BASE_COLUMNS = [
  {
    key: 'studentName', header: 'الطالب', sortable: true,
    cell: (r) => (
      <>
        <p className="font-semibold text-ink-900">{r.studentName}</p>
        <p className="text-xs text-ink-600">{r.teacher}</p>
        {(r.email || r.phone) && (
          <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-600">
            {r.email && <Ltr>{r.email}</Ltr>}{r.phone && <Ltr>{r.phone}</Ltr>}
          </p>
        )}
      </>
    ),
  },
  {
    key: 'plan', header: 'الاشتراك',
    cell: (r) => (
      <>
        <p>اشتراك {r.plan}{r.months ? ` (${monthsLabel(r.months)})` : ''}</p>
        {r.invoiceNumber && <p className="mt-0.5 text-xs text-ink-600">فاتورة <Ltr className="font-mono font-semibold">{r.invoiceNumber}</Ltr></p>}
      </>
    ),
  },
  {
    key: 'amount', header: 'المبلغ', sortable: true, sortValue: (r) => (r.amount == null ? null : Number(r.amount)),
    cell: (r) => (
      <div className="flex items-center gap-2.5">
        <PaymentIcon code={r.method} size={32} className="shrink-0" />
        <div>
          <p className="font-bold text-ink-900">{r.amount != null ? <Ltr>{money(r.amount)}</Ltr> : '—'}</p>
          <p className="text-xs text-ink-600">
            {METHOD_META[r.method]?.label || r.method}
            {Number(r.feeAmount) > 0 && <> · منها رسوم <Ltr>{money(r.feeAmount)}</Ltr></>}
          </p>
        </div>
      </div>
    ),
  },
  {
    key: 'createdAt', header: 'التحويل', sortable: true,
    cell: (r) => (
      <div className="space-y-0.5 text-xs text-ink-600">
        {r.reference && <p>رقم العملية: <Ltr className="font-semibold text-ink-800">{r.reference}</Ltr></p>}
        {r.sender && <p>من: <Ltr className="font-semibold text-ink-800">{r.sender}</Ltr></p>}
        <p>{timeAgo(r.createdAt)}</p>
      </div>
    ),
  },
  {
    key: 'status', header: 'الحالة',
    cell: (r) => {
      const s = STATUS[r.status] || { label: r.status, tone: 'neutral' }
      return (
        <>
          <Tag tone={s.tone}>{s.label}</Tag>
          {r.status === 'REJECTED' && r.note && <p className="mt-1 max-w-[16rem] text-xs text-rose-700">السبب: {r.note}</p>}
        </>
      )
    },
  },
]

/** Receipts students sent in: check each against its transfer, then approve it (the subscription starts) or send it back. */
export default function PaymentSubmissions({ refresh, onChanged }) {
  const [status, setStatus] = useState('SUBMITTED')
  const [busyId, setBusyId] = useState(null)
  const [receiptOf, setReceiptOf] = useState(null)
  const payments = useResource('/admin/payments', { params: { status }, deps: [refresh] })

  const decide = useAction(async (row, request) => {
    setBusyId(row.id)
    try { return await request() } finally { setBusyId(null) }
  }, { onSuccess: onChanged })

  const approve = (r) => {
    if (!window.confirm(`تأكيد دفع ${r.studentName} (${money(r.amount)})؟ اشتراكه في ${r.plan} هيبدأ على طول.`)) return
    decide.run(r, () => api.post(`/admin/payments/${r.id}/approve`))
  }
  const reject = (r) => {
    const reason = window.prompt('سبب الرفض (هيوصل للطالب):', 'المبلغ ما وصلش أو رقم العملية مش صحيح')
    if (!reason) return
    decide.run(r, () => api.post(`/admin/payments/${r.id}/reject`, { reason }))
  }

  const columns = status === 'SUBMITTED' ? [
    ...BASE_COLUMNS.filter((c) => c.key !== 'status'),
    {
      key: 'approve', header: 'تأكيد', align: 'end',
      cell: (r) => (
        <PendingButton type="button" pending={busyId === r.id} disabled={decide.pending} icon={CheckCircle2}
          onClick={() => approve(r)} className="btn-soft btn-sm" aria-label={`أكّد دفع ${r.studentName}`}>أكّد</PendingButton>
      ),
    },
  ] : BASE_COLUMNS
  const rows = payments.data || []
  // While a different tab is loading, the previous tab's rows are not this tab's answer.
  const stale = payments.loading && rows.some((r) => r.status !== status)

  return (
    <section className="space-y-3">
      <h3 className="section-title">المدفوعات</h3>
      <FilterBar count={payments.data && !stale ? `${fmtNum(rows.length)} دفعة` : null}>
        <FilterChips label="حالة المدفوعات" value={status} onChange={setStatus} options={TABS} />
      </FilterBar>
      <Notice tone="danger">{decide.error}</Notice>
      <DataTable
        caption={`المدفوعات: ${STATUS[status].label}`} columns={columns} rows={stale ? [] : rows}
        loading={payments.loading} error={payments.error} onRetry={payments.reload}
        empty={status === 'SUBMITTED' ? EMPTY.SUBMITTED : EMPTY.OTHER}
        actionsLabel={(r) => `خيارات دفعة ${r.studentName}`}
        rowActions={(r) => [
          { label: 'الإيصال', icon: ImageIcon, hidden: !r.hasReceipt, onClick: () => setReceiptOf(r) },
          { label: 'ارفض', icon: XCircle, danger: true, hidden: r.status !== 'SUBMITTED', disabled: decide.pending, onClick: () => reject(r) },
        ]}
      />
      {receiptOf && <ReceiptModal payment={receiptOf} onClose={() => setReceiptOf(null)} />}
    </section>
  )
}
