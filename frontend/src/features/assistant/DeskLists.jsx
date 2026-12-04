import { Link } from 'react-router-dom'
import { AlertTriangle, CalendarX2, CheckCircle2, NotebookPen } from 'lucide-react'
import { EmptyState, Section, Tag } from '../../components/ui'
import { PendingButton } from '../_shared'
import { NOTE_KINDS, PRIORITIES, dayLabel } from './labels'
import { ROW_BTN } from './desk.config'

const STUDENT_LINK = 'font-semibold text-brand-700 hover:underline'

function ListSection({ title, items, empty, keyOf = (item) => item.id, children }) {
  return (
    <Section title={title}>
      {items.length === 0
        ? <EmptyState {...empty} />
        : <ul className="divide-y divide-ink-100">{items.map((item, i) => <li key={keyOf(item, i)} className="py-3 first:pt-0 last:pb-0">{children(item)}</li>)}</ul>}
    </Section>
  )
}

/** Due date with its "late" state spelled out. */
export function DueDate({ task }) {
  if (!task.dueDate) return null
  return task.overdue
    ? <Tag tone="danger">متأخرة · {dayLabel(task.dueDate)}</Tag>
    : <span>{dayLabel(task.dueDate)}</span>
}

/** The four lists under the desk figures: open tasks, due follow-ups, today's absences, students at risk. */
export default function DeskLists({ desk, isTeacher, onFinish, finishing }) {
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <ListSection title={isTeacher ? 'مهام المساعد المفتوحة' : 'مهامي'} items={desk.tasks}
        empty={{ icon: CheckCircle2, title: 'مفيش مهام مفتوحة', hint: 'كل حاجة خلصانة.' }}>
        {(t) => (
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink-900">{t.title}</p>
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-600">
                <Tag tone={PRIORITIES[t.priority]?.tone}>أولوية {PRIORITIES[t.priority]?.label}</Tag>
                <DueDate task={t} />
                {t.studentName && <Link to={`/app/students/${t.studentId}`} className={STUDENT_LINK}>{t.studentName}</Link>}
              </p>
            </div>
            <PendingButton type="button" pending={finishing} icon={CheckCircle2} className={`btn-soft shrink-0 ${ROW_BTN}`}
              aria-label={`تمت: ${t.title}`} onClick={() => onFinish(t)}>تمت</PendingButton>
          </div>
        )}
      </ListSection>

      <ListSection title="متابعات مستحقة" items={desk.followUps} empty={{ icon: NotebookPen, title: 'مفيش متابعات مستحقة' }}>
        {(n) => (
          <>
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <Link to={`/app/students/${n.studentId}`} className={STUDENT_LINK}>{n.studentName}</Link>
              <Tag tone="brand">{NOTE_KINDS[n.kind] || n.kind}</Tag>
              <span className="text-xs text-ink-600">{dayLabel(n.followUpOn)}</span>
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-700">{n.body}</p>
          </>
        )}
      </ListSection>

      <ListSection title="غياب النهاردة" items={desk.absentToday} keyOf={(a, i) => `${a.studentId}-${i}`}
        empty={{ icon: CalendarX2, title: 'مفيش غياب متسجّل النهاردة' }}>
        {(a) => (
          <div className="flex items-center justify-between gap-3 text-sm">
            <Link to={`/app/students/${a.studentId}`} className={STUDENT_LINK}>{a.studentName}</Link>
            <span className="text-xs text-ink-600">{a.session}</span>
          </div>
        )}
      </ListSection>

      <ListSection items={desk.atRisk} empty={{ icon: CheckCircle2, title: 'مفيش طلاب متعثّرين' }}
        title={<span className="inline-flex items-center gap-2"><AlertTriangle size={18} aria-hidden="true" className="text-amber-600" />طلاب يحتاجون اهتماماً</span>}>
        {(s) => (
          <div className="flex items-center justify-between gap-3 text-sm">
            <Link to={`/app/students/${s.id}`} className={STUDENT_LINK}>{s.name}</Link>
            <span className="tabular text-xs text-ink-600">أداء {Math.round(s.overallPercent)}٪ · حضور {Math.round(s.attendanceRate)}٪</span>
          </div>
        )}
      </ListSection>
    </div>
  )
}
