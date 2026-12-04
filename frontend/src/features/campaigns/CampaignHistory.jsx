import { Megaphone } from 'lucide-react'
import { fmtDateTime } from '../../lib/format'
import { Tag } from '../../components/ui'
import { DataTable } from '../_shared'
import { audienceLabel } from './campaigns.config'

const EMPTY = { icon: Megaphone, title: 'لا توجد حملات بعد', hint: 'أول حملة ترسلها من «حملة جديدة» هتظهر هنا.' }

const COLUMNS = [
  {
    key: 'title', header: 'الحملة', sortable: true,
    cell: (a) => (
      <>
        <p className="font-semibold text-ink-900">{a.title}</p>
        <p className="mt-0.5 line-clamp-2 max-w-prose text-ink-600">{a.body}</p>
      </>
    ),
  },
  { key: 'audience', header: 'الجمهور', sortable: true, sortValue: (a) => audienceLabel(a.audience), cell: (a) => <Tag>{audienceLabel(a.audience)}</Tag> },
  { key: 'createdAt', header: 'تاريخ الإرسال', sortable: true, className: 'whitespace-nowrap', cell: (a) => fmtDateTime(a.createdAt) },
]

/** Announcements already sent, in the order the server returns them until a column is sorted. */
export default function CampaignHistory({ campaigns }) {
  return (
    <section className="space-y-3 lg:col-span-5">
      <h3 className="section-title">الحملات السابقة</h3>
      <DataTable caption="الحملات السابقة" columns={COLUMNS} rows={campaigns.data}
        loading={campaigns.loading} error={campaigns.error} onRetry={campaigns.reload} empty={EMPTY} />
    </section>
  )
}
