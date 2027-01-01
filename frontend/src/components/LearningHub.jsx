import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Play, Search, UploadCloud } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { useResource } from '../hooks/useResource'
import { EmptyState, Resource, Skeleton, StatTile } from './ui'
import { Paged } from '../features/_shared'
import CourseShelf from '../features/learning/hub/CourseShelf'
import { HUB_FILTERS, hubCopy, hubTotals } from '../features/learning/hub/hub.config'
import PageHero from './shell/PageHero'

function HubSkeleton({ compact }) {
  return (
    <div className="space-y-5" role="status" aria-label="جارٍ التحميل">
      {!compact && <Skeleton className="h-44 w-full rounded-3xl" />}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-64 w-full rounded-2xl" />)}
      </div>
    </div>
  )
}

/**
 * The learning library: every course with its videos, files and progress.
 * `compact` is the dashboard cut (heading + three courses). `resource` lets a parent that already
 * loaded `/learning` share it instead of fetching twice.
 */
export default function LearningHub({ compact = false, resource }) {
  const { user } = useAuth()
  const own = useResource(resource ? null : '/learning')
  const student = user.role === 'STUDENT'
  const copy = hubCopy(user.role)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')

  return (
    <Resource resource={resource || own} skeleton={<HubSkeleton compact={compact} />}>
      {(courses) => {
        const test = (HUB_FILTERS.find((f) => f.key === filter) || HUB_FILTERS[0]).test
        const filtered = courses.filter((c) => `${c.summary.title} ${c.summary.teacherName || ''}`.includes(query) && test(c))
        const next = courses.find((c) => c.nextLessonId)
        const PrimaryIcon = student ? Play : UploadCloud
        return (
          <section className="space-y-6">
            {!compact && (
              <>
                <PageHero description={copy.description} group="learning"
                  actions={(
                    <Link to={student && next ? `/app/courses/${next.summary.id}?lesson=${next.nextLessonId}` : '/app/courses'} className="btn-primary">
                      <PrimaryIcon size={17} aria-hidden="true" />
                      {student ? (next ? 'كمّل تعلّمك' : 'استكشف الكورسات') : 'إدارة الكورسات'}
                      <ArrowLeft size={16} aria-hidden="true" />
                    </Link>
                  )} />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {hubTotals(courses, student).map((t) => <StatTile key={t.label} {...t} />)}
                </div>
              </>
            )}

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="section-title">{copy.heading}</h2>
                <p className="mt-0.5 text-sm text-ink-500">{copy.sub}</p>
              </div>
              {compact ? (
                <Link to="/app/learning" className="btn-soft">المكتبة كاملة <ArrowLeft size={15} aria-hidden="true" /></Link>
              ) : (
                <div className="relative w-full sm:w-72">
                  <Search size={17} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
                  <input type="search" aria-label="ابحث في مكتبتك" className="input ps-10" placeholder="ابحث عن كورس أو مدرس..."
                    value={query} onChange={(e) => setQuery(e.target.value)} />
                </div>
              )}
            </div>

            {!compact && (
              <div role="group" aria-label="تصفية المحتوى" className="flex flex-wrap gap-2">
                {HUB_FILTERS.map((f) => (
                  <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
                    className={filter === f.key ? 'btn-primary' : 'btn-ghost'}>{f.label}</button>
                ))}
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="card">
                <EmptyState topic={courses.length ? 'search' : 'courses'} title={courses.length ? 'لا توجد نتائج مطابقة' : copy.emptyTitle} hint={copy.emptyHint}
                  action={<Link to="/app/courses" className="btn-soft">تصفّح الكورسات <ArrowLeft size={15} aria-hidden="true" /></Link>} />
              </div>
            ) : compact ? <CourseShelf courses={filtered.slice(0, 3)} role={user.role} /> : (
              <Paged items={filtered} noun="كورس" resetKey={`${query}|${filter}`}>{(rows) => <CourseShelf courses={rows} role={user.role} />}</Paged>
            )}
          </section>
        )
      }}
    </Resource>
  )
}
