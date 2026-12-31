import { useEffect, useState } from 'react'
import { CheckCircle2, History } from 'lucide-react'
import { ErrorState, SkeletonList } from '../../../components/ui'
import { PendingButton } from '../../_shared'
import { useResource } from '../../../hooks/useResource'
import { fmtDateTime } from '../../../lib/format'
import { EVENT_LABELS, adminReadError } from '../applications'

/**
 * The application's recorded events, oldest first, a page at a time (`nextCursor` is sent back as `afterId`). Only
 * the event and its time: the server names no actor, and a step that has not happened is not drawn.
 */
export default function ApplicationAuditHistory({ applicationId }) {
  const [afterId, setAfterId] = useState(null)
  const [events, setEvents] = useState([])
  const page = useResource(`/platform/admin/applications/${applicationId}/events`, { params: afterId ? { afterId } : undefined })
  const { data } = page
  useEffect(() => {
    if (data) setEvents((seen) => [...seen, ...data.items.filter((e) => !seen.some((s) => s.id === e.id))])
  }, [data])
  return (
    <section className="card p-5 sm:p-6">
      <h3 className="section-title flex items-center gap-2"><History size={18} className="text-brand-600" aria-hidden="true" /> سجل الأحداث</h3>
      <ol className="mt-4 space-y-4">
        {events.map((event) => (
          <li key={event.id} className="flex items-start gap-3">
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700"><CheckCircle2 size={16} aria-hidden="true" /></span>
            <div>
              <p className="text-sm font-bold text-ink-900">{EVENT_LABELS[event.eventType] || <bdi dir="ltr">{event.eventType}</bdi>}</p>
              <p className="text-xs text-ink-500">{fmtDateTime(event.occurredAt)}</p>
            </div>
          </li>
        ))}
      </ol>
      {!data && page.loading && <SkeletonList rows={2} className="h-10" />}
      {page.error && <ErrorState message={adminReadError(page.status)} onRetry={page.reload} />}
      {data && !data.items.length && !events.length && <p className="text-sm text-ink-500">لا توجد أحداث مسجلة.</p>}
      {data?.nextCursor && (
        <PendingButton type="button" pending={page.loading} className="btn-soft btn-sm mt-4" onClick={() => setAfterId(data.nextCursor)}>أحداث أكتر</PendingButton>
      )}
    </section>
  )
}
