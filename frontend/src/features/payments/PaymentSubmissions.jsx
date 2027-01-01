import { useEffect, useState } from 'react'
import { CheckCircle2, Image as ImageIcon, XCircle } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum, timeAgo } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import PaymentIcon, { METHOD_META } from '../../components/payments/PaymentIcon'
import { monthsLabel } from '../../lib/subscriptions'
import { ConfirmDialog, DataTable, FilterBar, FilterChips, Ltr, Pagination, useDebounced } from '../_shared'
import ReasonDialog from './ReasonDialog'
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
  SUBMITTED: { title: 'مفيش مدفوعات مستنية مراجعة', hint: 'أول ما طالب يبعت إيصال تحويل هيظهر هنا عشان تأكّده أو ترفضه.' },
  OTHER: { title: 'مفيش حاجة هنا لسه' },
  SEARCH: { title: 'مفيش دفعات بالبحث ده', hint: 'جرّب اسم الطالب أو رقم الفاتورة أو رقم العملية.' },
}

const BASE_COLUMNS = [
  {
    key: 'studentName', header: 'الطالب', primary: true,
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
    key: 'amount', header: 'المبلغ',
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
    key: 'createdAt', header: 'التحويل',
    cell: (r) => (
      <div className="space-y-0.5 text-xs text-ink-600">
        {r.reference && <p>رقم العملية: <Ltr className="font-semibold text-ink-800">{r.reference}</Ltr></p>}
        {r.referenceUsedOn && <p className="font-semibold text-rose-700">نفس رقم العملية مبعوت لفاتورة <Ltr>{r.referenceUsedOn}</Ltr></p>}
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

const PAGE_SIZE = 20

/** Receipts students sent in: check each against its transfer, then approve it (the subscription starts) or send it back. */
export default function PaymentSubmissions({ refresh, onChanged }) {
  const [status, setStatus] = useState('SUBMITTED')
  const [q, setQ] = useState('')
  const query = useDebounced(q.trim())
  const [page, setPage] = useState(0)
  const [receiptOf, setReceiptOf] = useState(null)
  const [approving, setApproving] = useState(null), [rejecting, setRejecting] = useState(null)
  const payments = useResource('/admin/payments', { params: { status, q: query || undefined, page, size: PAGE_SIZE }, deps: [refresh] })
  const { items: rows = [], total = 0 } = payments.data || {}
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // The last row of the last page was settled: step back instead of showing an empty page.
  useEffect(() => { if (payments.data && page >= pages) setPage(pages - 1) }, [payments.data, page, pages])

  const approve = useAction((r) => api.post(`/admin/payments/${r.id}/approve`), { onSuccess: () => { setApproving(null); onChanged() } })
  const reject = useAction((r, reason) => api.post(`/admin/payments/${r.id}/reject`, { reason }), { onSuccess: () => { setRejecting(null); onChanged() } })

  const columns = status === 'SUBMITTED' ? [
    ...BASE_COLUMNS.filter((c) => c.key !== 'status'),
    {
      key: 'approve', header: 'تأكيد', align: 'end',
      cell: (r) => (
        <button type="button" onClick={() => { approve.clearError(); setApproving(r) }} className="btn-soft btn-sm" aria-label={`أكّد دفع ${r.studentName}`}>
          <CheckCircle2 size={16} aria-hidden="true" />أكّد
        </button>
      ),
    },
  ] : BASE_COLUMNS
  // While a different tab is loading, the previous tab's rows are not this tab's answer.
  const stale = payments.loading && rows.some((r) => r.status !== status)

  return (
    <section className="space-y-3">
      <h2 className="section-title">المدفوعات</h2>
      <FilterBar search={{ value: q, onChange: (v) => { setQ(v); setPage(0) }, label: 'بحث في المدفوعات', placeholder: 'اسم الطالب، رقم الفاتورة أو العملية' }}
        count={payments.data && !stale ? `${fmtNum(total)} دفعة` : null} active={!!q} onClear={() => { setQ(''); setPage(0) }}>
        <FilterChips label="حالة المدفوعات" value={status} onChange={(v) => { setStatus(v); setPage(0) }} options={TABS} />
      </FilterBar>
      <DataTable
        caption={`المدفوعات: ${STATUS[status].label}`} columns={columns} rows={stale ? [] : rows} pageSize={null}
        loading={payments.loading} error={payments.error} onRetry={payments.reload} topic={query ? 'search' : 'payments'}
        empty={query ? EMPTY.SEARCH : status === 'SUBMITTED' ? EMPTY.SUBMITTED : EMPTY.OTHER}
        actionsLabel={(r) => `خيارات دفعة ${r.studentName}`}
        rowActions={(r) => [
          { label: 'الإيصال', icon: ImageIcon, hidden: !r.hasReceipt, onClick: () => setReceiptOf(r) },
          { label: 'ارفض', icon: XCircle, danger: true, hidden: r.status !== 'SUBMITTED', onClick: () => { reject.clearError(); setRejecting(r) } },
        ]}
      />
      {pages > 1 && !stale && <Pagination page={page} totalPages={pages} onChange={setPage} summary={`${fmtNum(total)} دفعة`} />}
      {receiptOf && <ReceiptModal payment={receiptOf} onClose={() => setReceiptOf(null)} />}
      {approving && (
        <ConfirmDialog title={`تأكيد دفع ${approving.studentName}؟`} confirmLabel="أكّد الدفع" tone="brand" pending={approve.pending} error={approve.error}
          onConfirm={() => approve.run(approving)} onClose={() => setApproving(null)}>
          <p>المبلغ <Ltr className="font-bold">{money(approving.amount)}</Ltr>، واشتراك {approving.plan} هيبدأ على طول.</p>
          {approving.referenceUsedOn && <p className="mt-2 font-semibold text-rose-700">رقم العملية ده مبعوت قبل كده لفاتورة <Ltr>{approving.referenceUsedOn}</Ltr>. اتأكد إنه تحويل تاني.</p>}
        </ConfirmDialog>
      )}
      {rejecting && (
        <ReasonDialog title={`رفض دفعة ${rejecting.studentName}`} suggestion="المبلغ ما وصلش أو رقم العملية مش صحيح" pending={reject.pending} error={reject.error}
          onConfirm={(reason) => reject.run(rejecting, reason)} onClose={() => setRejecting(null)} />
      )}
    </section>
  )
}
