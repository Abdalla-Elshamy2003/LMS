import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { fmtDateTime } from '../../lib/format'
import { Tag } from '../../components/ui'
import { PRIORITIES, TASK_STATUSES } from './labels'
import { ROW_BTN } from './desk.config'
import { DueDate } from './DeskLists'

/** The next step for a task, by its status: [status to move to, label, button class, icon]. */
const NEXT_STEPS = {
  TODO: [['DOING', 'ابدأ', 'btn-ghost'], ['DONE', 'تمت', 'btn-soft', CheckCircle2]],
  DOING: [['DONE', 'تمت', 'btn-soft', CheckCircle2]],
  DONE: [['TODO', 'إعادة فتح', 'btn-ghost']],
}

function TaskCell({ task }) {
  const done = task.status === 'DONE'
  return (
    <div className="min-w-[220px] max-w-md whitespace-normal">
      <p className={`font-semibold ${done ? 'text-ink-500 line-through' : 'text-ink-900'}`}>{task.title}</p>
      {task.details && <p className="mt-1 text-xs leading-relaxed text-ink-600">{task.details}</p>}
      {done && <p className="mt-1 text-xs text-emerald-800">اكتملت {fmtDateTime(task.completedAt)}{task.resultNote ? ` — ${task.resultNote}` : ''}</p>}
    </div>
  )
}

/** Columns of the tasks table. `onStatus(task, status)` moves a task; `pending` locks the buttons while a change is saving. */
export const taskColumns = ({ onStatus, pending }) => [
  { key: 'title', header: 'المهمة', primary: true, sortable: true, cell: (t) => <TaskCell task={t} /> },
  { key: 'priority', header: 'الأولوية', cell: (t) => <Tag tone={PRIORITIES[t.priority]?.tone}>{PRIORITIES[t.priority]?.label}</Tag> },
  { key: 'status', header: 'الحالة', cell: (t) => <Tag tone={TASK_STATUSES[t.status]?.tone}>{TASK_STATUSES[t.status]?.label || t.status}</Tag> },
  { key: 'dueDate', header: 'الموعد النهائي', sortable: true, className: 'whitespace-nowrap', cell: (t) => (t.dueDate ? <DueDate task={t} /> : '—') },
  {
    key: 'studentName', header: 'الطالب والكورس', cell: (t) => (
      <div className="space-y-0.5">
        {t.studentName && <Link to={`/app/students/${t.studentId}`} className="block font-semibold text-brand-700 hover:underline">{t.studentName}</Link>}
        {t.courseTitle && <p className="text-xs text-ink-600">{t.courseTitle}</p>}
        {!t.studentName && !t.courseTitle && '—'}
      </div>
    ),
  },
  { key: 'assignedToName', header: 'المكلَّف', cell: (t) => t.assignedToName || 'بدون تكليف' },
  {
    key: 'next', header: 'الخطوة التالية', cell: (t) => (
      <div className="flex gap-1.5">
        {(NEXT_STEPS[t.status] || []).map(([status, label, cls, Icon]) => (
          <button key={status} type="button" disabled={pending} onClick={() => onStatus(t, status)} className={`${cls} ${ROW_BTN}`}>
            {Icon && <Icon size={15} aria-hidden="true" />}{label}
          </button>
        ))}
      </div>
    ),
  },
]
