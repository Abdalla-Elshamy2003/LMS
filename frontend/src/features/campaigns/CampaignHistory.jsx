import { fmtDateTime, fmtNum } from '../../lib/format'
import { Tag } from '../../components/ui'
import { DataTable } from '../_shared'
import { audienceLabel } from './campaigns.config'
import { deliverySummary } from './deliveries.config'

const EMPTY = { title: 'لا توجد حملات بعد', hint: 'أول حملة ترسلها من «حملة جديدة» هتظهر هنا.' }

const COLUMNS = [
  {
    key: 'title', header: 'الحملة', primary: true, sortable: true,
    cell: (a) => (
      <>
        <p className="font-semibold text-ink-900">{a.title}</p>
        <p className="mt-0.5 line-clamp-2 max-w-prose text-ink-600">{a.body}</p>
      </>
    ),
  },
  { key: 'audience', header: 'الجمهور', sortable: true, sortValue: (a) => audienceLabel(a.audience), cell: (a) => <Tag>{audienceLabel(a.audience)}</Tag> },
  {
    key: 'recipients', header: 'وصلت لـ', sortable: true, sortValue: (a) => a.recipients ?? -1,
    cell: (a) => (
      <>
        <p className="tabular">{a.recipients == null ? '—' : `${fmtNum(a.recipients)} شخص`}</p>
        {deliverySummary(a.deliveries) && <p className="mt-0.5 text-xs text-ink-600">بره المنصة: {deliverySummary(a.deliveries)}</p>}
      </>
    ),
  },
  { key: 'createdAt', header: 'تاريخ الإرسال', sortable: true, className: 'whitespace-nowrap', cell: (a) => fmtDateTime(a.createdAt) },
]

/** Announcements already sent, in the order the server returns them until a column is sorted. */
export default function CampaignHistory({ campaigns }) {
  return (
    <section className="space-y-3 lg:col-span-5">
      <h2 className="section-title">الحملات السابقة</h2>
      <DataTable caption="الحملات السابقة" columns={COLUMNS} rows={campaigns.data}
        loading={campaigns.loading} error={campaigns.error} onRetry={campaigns.reload} empty={EMPTY} topic="messages" />
    </section>
  )
}
