import { KeyRound } from 'lucide-react'
import { fmtDateTime, fmtNum } from '../../lib/format'
import { EmptyState, Resource, SkeletonList, Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { STATUS, sessionStateLabel } from './attendance.config'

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

function sessionColumns(onCheckIn) {
  return [
    { key: 'title', header: 'الحصة', primary: true, cell: (s) => <span className="font-semibold text-ink-900">{s.title}</span> },
    { key: 'scheduledStart', header: 'الموعد', cell: (s) => fmtDateTime(s.scheduledStart) },
    {
      key: 'status', header: 'الحضور',
      cell: (s) => {
        // What is recorded comes first: someone already present has nothing left to do. Marked absent can still walk in.
        const mine = STATUS[s.myStatus]
        const canCheckIn = s.status === 'OPEN' && (!mine || s.myStatus === 'ABSENT')
        return (
          <span className="flex flex-wrap items-center gap-2">
            {mine && <Tag tone={mine.tone} icon={mine.icon}>{mine.label}</Tag>}
            {canCheckIn && <button type="button" onClick={() => onCheckIn(s)} className="btn-primary"><KeyRound size={16} aria-hidden="true" />تسجيل الحضور</button>}
            {!mine && !canCheckIn && <Tag>{sessionStateLabel(s.status)}</Tag>}
          </span>
        )
      },
    },
  ]
}

function SessionList({ course, onCheckIn }) {
  if (!course) return <div className="card"><EmptyState topic="attendance" title="اختر كورساً لعرض حصصه" /></div>
  return (
    <DataTable caption={`حصص ${course.courseTitle}`} columns={sessionColumns(onCheckIn)} rows={course.sessions} topic="attendance"
      empty={{ title: 'لا توجد حصص مسجّلة لهذا الكورس بعد' }} pageSize={20} maxHeight={null} />
  )
}

/** The student picks a course, then checks into the session that is open. */
export default function MySessions({ resource, selected, onSelect, onCheckIn }) {
  return (
    <Resource resource={resource} skeleton={<SkeletonList rows={3} />}
      empty={<div className="card"><EmptyState topic="courses" title="لست مسجَّلاً في أي كورس بعد" hint="التحق بكورس من صفحة الكورسات أولاً" /></div>}>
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
