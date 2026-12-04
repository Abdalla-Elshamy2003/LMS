import { BookOpen, CalendarCheck, KeyRound } from 'lucide-react'
import { fmtDateTime, fmtNum } from '../../lib/format'
import { EmptyState, Resource, SkeletonList, Tag } from '../../components/ui'
import { sessionStateLabel } from './attendance.config'

function CoursePicker({ courses, selected, onSelect }) {
  return (
    <section className="card self-start p-4" aria-labelledby="my-courses-title">
      <h3 id="my-courses-title" className="section-title mb-3 px-1">كورساتي</h3>
      <ul className="space-y-1.5">
        {courses.map((c) => {
          const on = selected === c.courseId
          return (
            <li key={c.courseId}>
              <button type="button" aria-pressed={on} onClick={() => onSelect(c.courseId)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-start transition-colors ${on ? 'border-brand-300 bg-brand-50' : 'border-transparent hover:bg-ink-50'}`}>
                <span className={`text-sm font-semibold ${on ? 'text-brand-900' : 'text-ink-800'}`}>{c.courseTitle}</span>
                <Tag className="shrink-0">{fmtNum(c.sessions.length)} حصة</Tag>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function SessionList({ course, onCheckIn }) {
  if (!course) return <div className="card"><EmptyState icon={CalendarCheck} title="اختر كورساً لعرض حصصه" /></div>
  if (course.sessions.length === 0) return <div className="card"><EmptyState icon={CalendarCheck} title="لا توجد حصص مسجّلة لهذا الكورس بعد" /></div>
  return (
    <ul className="card divide-y divide-ink-100" aria-label={`حصص ${course.courseTitle}`}>
      {course.sessions.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink-900">{s.title}</p>
            <p className="text-xs text-ink-600">{fmtDateTime(s.scheduledStart)}</p>
          </div>
          {s.status === 'OPEN'
            ? <button type="button" onClick={() => onCheckIn(s)} className="btn-primary shrink-0"><KeyRound size={16} aria-hidden="true" />تسجيل الحضور</button>
            : <Tag className="shrink-0">{sessionStateLabel(s.status)}</Tag>}
        </li>
      ))}
    </ul>
  )
}

/** The student picks a course, then checks into the session that is open. */
export default function MySessions({ resource, selected, onSelect, onCheckIn }) {
  return (
    <Resource resource={resource} skeleton={<SkeletonList rows={3} />}
      empty={<div className="card"><EmptyState icon={BookOpen} title="لست مسجَّلاً في أي كورس بعد" hint="التحق بكورس من صفحة الكورسات أولاً" /></div>}>
      {(courses) => {
        const current = selected ?? courses[0]?.courseId
        return (
          <div className="grid gap-5 lg:grid-cols-3">
            <CoursePicker courses={courses} selected={current} onSelect={onSelect} />
            <div className="lg:col-span-2"><SessionList course={courses.find((c) => c.courseId === current)} onCheckIn={onCheckIn} /></div>
          </div>
        )
      }}
    </Resource>
  )
}
