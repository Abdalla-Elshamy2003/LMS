import { History } from 'lucide-react'
import { fmtDateTime } from '../../lib/format'
import { EmptyState, Resource, SkeletonList, Tag } from '../../components/ui'
import { STATUS } from './attendance.config'

/** The student's own attendance record, newest as the server sends it. */
export default function MyHistory({ resource }) {
  return (
    <Resource resource={resource} skeleton={<SkeletonList rows={4} className="h-14" />}
      empty={<div className="card"><EmptyState icon={History} title="لا يوجد سجل حضور بعد" /></div>}>
      {(history) => (
        <ul className="card divide-y divide-ink-100">
          {history.map((h) => {
            const status = STATUS[h.status]
            return (
              <li key={h.sessionId} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-900">{h.sessionTitle}</p>
                  <p className="text-xs text-ink-600">{h.courseTitle} · {fmtDateTime(h.scheduledStart)}</p>
                </div>
                <Tag tone={status?.tone} icon={status?.icon} className="shrink-0">{status?.label || h.status}</Tag>
              </li>
            )
          })}
        </ul>
      )}
    </Resource>
  )
}
