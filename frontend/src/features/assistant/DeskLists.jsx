import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Tag } from '../../components/ui'
import { fmtRate } from '../../lib/format'
import { DataTable, PendingButton } from '../_shared'
import { NOTE_KINDS, PRIORITIES, dayLabel } from './labels'
import { ROW_BTN } from './desk.config'

const STUDENT_LINK = 'font-semibold text-brand-700 hover:underline'
const studentLink = (id, name) => <Link to={`/app/students/${id}`} className={STUDENT_LINK}>{name}</Link>

/** One titled list of the desk, as a table. Rows carry their position so repeated entries still get their own key. */
function DeskTable({ title, caption, columns, rows, topic, empty }) {
  return (
    <section className="min-w-0 space-y-3">
      <h2 className="section-title flex items-center gap-2">{title}</h2>
      <DataTable caption={caption} columns={columns} rows={rows.map((row, i) => ({ ...row, rowIndex: i }))} rowKey={(r) => r.rowIndex}
        topic={topic} empty={{ compact: true, ...empty }} maxHeight={null} minWidth="min-w-[440px]" dense />
    </section>
  )
}

/** Due date with its "late" state spelled out. */
export function DueDate({ task }) {
  if (!task.dueDate) return null
  return task.overdue
    ? <Tag tone="danger">متأخرة · {dayLabel(task.dueDate)}</Tag>
    : <span>{dayLabel(task.dueDate)}</span>
}

const taskColumns = (onFinish, finishing) => [
  { key: 'title', header: 'المهمة', primary: true, cell: (t) => <span className="font-semibold text-ink-900">{t.title}</span> },
  { key: 'priority', header: 'الأولوية', cell: (t) => <Tag tone={PRIORITIES[t.priority]?.tone}>أولوية {PRIORITIES[t.priority]?.label}</Tag> },
  { key: 'dueDate', header: 'الموعد', className: 'whitespace-nowrap text-xs', cell: (t) => (t.dueDate ? <DueDate task={t} /> : '—') },
  { key: 'studentName', header: 'الطالب', cell: (t) => (t.studentName ? studentLink(t.studentId, t.studentName) : '—') },
  {
    key: 'finish', header: 'إجراء', align: 'end',
    cell: (t) => (
      <PendingButton type="button" pending={finishing} icon={CheckCircle2} className={`btn-soft shrink-0 ${ROW_BTN}`}
        aria-label={`تمت: ${t.title}`} onClick={() => onFinish(t)}>تمت</PendingButton>
    ),
  },
]

const FOLLOW_UP_COLUMNS = [
  { key: 'studentName', header: 'الطالب', primary: true, cell: (n) => studentLink(n.studentId, n.studentName) },
  { key: 'kind', header: 'النوع', cell: (n) => <Tag tone="brand">{NOTE_KINDS[n.kind] || n.kind}</Tag> },
  { key: 'followUpOn', header: 'الموعد', className: 'whitespace-nowrap text-xs', cell: (n) => dayLabel(n.followUpOn) },
  { key: 'body', header: 'الملاحظة', cell: (n) => <p className="min-w-[12rem] whitespace-normal leading-relaxed text-ink-700">{n.body}</p> },
]

const ABSENT_COLUMNS = [
  { key: 'studentName', header: 'الطالب', primary: true, cell: (a) => studentLink(a.studentId, a.studentName) },
  { key: 'session', header: 'الحصة', cell: (a) => <span className="text-ink-600">{a.session}</span> },
]

const AT_RISK_COLUMNS = [
  { key: 'name', header: 'الطالب', primary: true, cell: (s) => studentLink(s.id, s.name) },
  { key: 'overallPercent', header: 'الأداء', align: 'end', cell: (s) => <span className="tabular">{fmtRate(s.overallPercent)}</span> },
  { key: 'attendanceRate', header: 'الحضور', align: 'end', cell: (s) => <span className="tabular">{fmtRate(s.attendanceRate)}</span> },
]

/** The four lists under the desk figures: open tasks, due follow-ups, today's absences, students at risk. */
export default function DeskLists({ desk, isTeacher, onFinish, finishing }) {
  const title = isTeacher ? 'مهام المساعد المفتوحة' : 'مهامي'
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <DeskTable title={title} caption={title} columns={taskColumns(onFinish, finishing)} rows={desk.tasks}
        topic="generic" empty={{ title: 'مفيش مهام مفتوحة', hint: 'كل حاجة خلصانة.' }} />

      <DeskTable title="متابعات مستحقة" caption="متابعات مستحقة" columns={FOLLOW_UP_COLUMNS} rows={desk.followUps}
        topic="messages" empty={{ title: 'مفيش متابعات مستحقة' }} />

      <DeskTable title="غياب النهاردة" caption="غياب النهاردة" columns={ABSENT_COLUMNS} rows={desk.absentToday}
        topic="attendance" empty={{ title: 'مفيش غياب متسجّل النهاردة' }} />

      <DeskTable caption="طلاب يحتاجون اهتماماً" columns={AT_RISK_COLUMNS} rows={desk.atRisk}
        title={<><AlertTriangle size={18} aria-hidden="true" className="text-amber-600" />طلاب يحتاجون اهتماماً</>}
        topic="students" empty={{ title: 'مفيش طلاب متعثّرين' }} />
    </div>
  )
}
