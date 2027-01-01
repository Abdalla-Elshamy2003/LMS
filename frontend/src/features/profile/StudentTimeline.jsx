import { EmptyState, Section, Spinner } from '../../components/ui'
import { timeAgo } from '../../lib/format'
import { TIMELINE_ICONS, TIMELINE_FALLBACK } from './studentProfile.config'

/** The student's activity, newest first, loaded a page at a time. */
export default function StudentTimeline({ events, hasMore, loadingMore, error, onLoadMore, className = '' }) {
  return (
    <Section title="النشاط الزمني" className={className}>
      {events.length === 0 ? <EmptyState topic="generic" title="لا يوجد نشاط بعد" hint="الحضور والواجبات والدرجات والمدفوعات ستظهر هنا بترتيب حدوثها." /> : (
        <ol className="relative space-y-5">
          <span className="absolute bottom-2 start-[17px] top-2 w-px bg-ink-200" aria-hidden="true" />
          {events.map((e) => {
            const { icon: Icon, color } = TIMELINE_ICONS[e.icon] || TIMELINE_FALLBACK
            return (
              <li key={e.id} className="relative flex gap-4">
                <span className={`relative z-10 grid h-9 w-9 shrink-0 place-items-center rounded-xl ring-4 ring-white ${color}`}><Icon size={16} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-ink-900">{e.title}</p>
                    <span className="whitespace-nowrap text-xs text-ink-500">{timeAgo(e.occurredAt)}</span>
                  </div>
                  {e.detail && <p className="text-sm text-ink-600">{e.detail}</p>}
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {error && <p role="alert" className="mt-4 text-sm font-semibold text-rose-700">{error}</p>}
      {hasMore && (
        <button type="button" onClick={onLoadMore} disabled={loadingMore} className="btn-ghost mt-5 w-full">
          {loadingMore ? <Spinner className="h-4 w-4 border-ink-200 border-t-ink-600" /> : 'عرض المزيد'}
        </button>
      )}
    </Section>
  )
}
