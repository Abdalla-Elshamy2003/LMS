import { fmtDateTime } from '../../lib/format'
import { Resource, SkeletonList, Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { STATUS } from './attendance.config'

const COLUMNS = [
  { key: 'sessionTitle', header: 'الحصة', primary: true, cell: (h) => <span className="font-semibold text-ink-900">{h.sessionTitle}</span> },
  { key: 'courseTitle', header: 'الكورس' },
  { key: 'scheduledStart', header: 'الموعد', cell: (h) => fmtDateTime(h.scheduledStart) },
  {
    key: 'status', header: 'الحالة',
    cell: (h) => { const status = STATUS[h.status]; return <Tag tone={status?.tone} icon={status?.icon}>{status?.label || h.status}</Tag> },
  },
]

/** The student's own attendance record, newest as the server sends it. */
export default function MyHistory({ resource }) {
  return (
    <Resource resource={resource} skeleton={<SkeletonList rows={4} className="h-14" />}>
      {(history) => (
        <DataTable caption="سجل حضوري" columns={COLUMNS} rows={history} rowKey={(h) => h.sessionId} topic="attendance"
          empty={{ title: 'لا يوجد سجل حضور بعد' }} pageSize={25} maxHeight={null} />
      )}
    </Resource>
  )
}
