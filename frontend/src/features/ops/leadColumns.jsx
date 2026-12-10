import { Tag } from '../../components/ui'
import { fmtDateTime, fmtNum } from '../../lib/format'
import { Ltr } from '../_shared'
import ApplicationChips from '../platform-subscriptions/components/ApplicationChips'

export const LEAD_COLUMNS = [
  { key: 'fullName', header: 'الاسم', sortable: true, primary: true, cell: (l) => <span className="font-semibold text-ink-900">{l.fullName}</span> },
  {
    key: 'contact', header: 'التواصل',
    cell: (l) => (
      <span className="flex flex-col gap-0.5 text-xs">
        <a href={`mailto:${l.email}`} className="text-brand-700 underline-offset-2 hover:underline"><Ltr>{l.email}</Ltr></a>
        {l.phone && <a href={`tel:${l.phone}`} className="text-brand-700 underline-offset-2 hover:underline"><Ltr>{l.phone}</Ltr></a>}
      </span>
    ),
  },
  { key: 'institutionType', header: 'نوع المؤسسة', cell: (l) => (l.institutionType ? <Tag tone="brand">{l.institutionType}</Tag> : '—') },
  { key: 'expectedStudents', header: 'الطلاب المتوقعون', align: 'end', sortable: true, sortValue: (l) => Number(l.expectedStudents) || 0, cell: (l) => (l.expectedStudents ? fmtNum(l.expectedStudents) : '—') },
  { key: 'message', header: 'الرسالة', className: 'min-w-[240px] max-w-[420px] whitespace-pre-line break-words', cell: (l) => l.message || '—' },
  { key: 'createdAt', header: 'التاريخ', sortable: true, cell: (l) => <span className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</span> },
]

/**
 * The extra column for platform subscription applications: plan, expected teachers, payment evidence and status read
 * from the lead's own message (labelled as request data, never verified), plus the way into ?application=<id>.
 * `applicationOf(lead)` returns the lead's application view or null for an ordinary inquiry, which shows a dash.
 */
export const leadApplicationColumn = ({ applicationOf, onOpen }) => ({
  key: 'application', header: 'طلب الاشتراك', className: 'min-w-[300px]',
  cell: (l) => {
    const application = applicationOf(l)
    return application ? <ApplicationChips lead={l} application={application} onOpen={() => onOpen(l)} /> : '—'
  },
})
