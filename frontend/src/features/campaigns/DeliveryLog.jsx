import { useState } from 'react'
import { fmtDateTime, fmtNum } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import { DataTable, FilterChips, Pagination } from '../_shared'
import { DELIVERY_FILTERS, deliveryReason, deliveryStatus } from './deliveries.config'
import { channelLabel } from './rules.config'

const PAGE_SIZE = 20
const EMPTY = { title: 'مفيش رسائل هنا', hint: 'أي رسالة تخرج بره المنصة (واتساب، SMS، إيميل) هتلاقي حالتها هنا.' }

const COLUMNS = [
  { key: 'title', header: 'الرسالة', primary: true, cell: (d) => <span className="font-semibold text-ink-900">{d.title}</span> },
  { key: 'recipientName', header: 'المستلم', cell: (d) => d.recipientName || '—' },
  { key: 'channel', header: 'القناة', cell: (d) => channelLabel(d.channel) },
  {
    key: 'status', header: 'الحالة',
    cell: (d) => (
      <span className="flex flex-col items-start gap-1">
        <Tag tone={deliveryStatus(d.status).tone}>{deliveryStatus(d.status).label}</Tag>
        {d.reason && <span className="text-xs text-ink-600">{deliveryReason(d.reason)}</span>}
      </span>
    ),
  },
  { key: 'createdAt', header: 'التاريخ', className: 'whitespace-nowrap', cell: (d) => fmtDateTime(d.createdAt) },
]

/** Messages that left the platform and what became of each, so a parent who got nothing can be explained. */
export default function DeliveryLog() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const log = useResource('/notifications/deliveries', { params: { page, size: PAGE_SIZE, ...(status ? { status } : {}) } })
  return (
    <section className="mt-8 space-y-3">
      <div>
        <h2 className="section-title">سجل الإرسال</h2>
        <p className="mt-0.5 text-sm text-ink-500">الرسائل اللي خرجت بره المنصة، ووصلت ولا لأ وليه.</p>
      </div>
      <FilterChips label="حالة الإرسال" options={DELIVERY_FILTERS} value={status} onChange={(next) => { setStatus(next); setPage(0) }} />
      <DataTable caption="سجل الإرسال" columns={COLUMNS} rows={log.data?.content} loading={log.loading} error={log.error}
        onRetry={log.reload} empty={EMPTY} topic="messages" />
      {log.data?.totalPages > 1 && <Pagination page={log.data.page} totalPages={log.data.totalPages} onChange={setPage} summary={`${fmtNum(log.data.totalElements)} رسالة`} />}
    </section>
  )
}
