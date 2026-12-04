import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import api from '../../lib/api'
import { fmtDateTime, fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Tag } from '../../components/ui'
import { DataTable, Notice } from '../_shared'
import { NOTE_KINDS, dayLabel } from './labels'
import { ROW_BTN } from './desk.config'

const OPEN_ONLY = { openOnly: true }

function FollowUp({ note }) {
  if (note.due) return <Tag tone="warning">مستحقة</Tag>
  return note.followUpOn ? dayLabel(note.followUpOn) : '—'
}

const noteColumns = ({ onResolve, pending }) => [
  { key: 'studentName', header: 'الطالب', primary: true, sortable: true, cell: (n) => <Link to={`/app/students/${n.studentId}`} className="font-semibold text-brand-700 hover:underline">{n.studentName}</Link> },
  { key: 'kind', header: 'النوع', cell: (n) => <Tag tone="brand">{NOTE_KINDS[n.kind] || n.kind}</Tag> },
  { key: 'followUpOn', header: 'موعد المتابعة', sortable: true, className: 'whitespace-nowrap', cell: (n) => <FollowUp note={n} /> },
  { key: 'body', header: 'الملاحظة', cell: (n) => <p className="min-w-[240px] max-w-lg whitespace-normal leading-relaxed">{n.body}</p> },
  { key: 'createdAt', header: 'كتبها', sortable: true, cell: (n) => <><p>{n.authorName}</p><p className="text-xs text-ink-600">{fmtDateTime(n.createdAt)}</p></> },
  {
    key: 'resolve', header: 'إجراء', cell: (n) => (
      <button type="button" disabled={pending} onClick={() => onResolve(n)} className={`btn-soft ${ROW_BTN}`}>
        <CheckCircle2 size={15} aria-hidden="true" />تمت المتابعة
      </button>
    ),
  },
]

/** Every open follow-up across all students; adding a note for one student lives on that student's profile. */
export default function OpenNotes() {
  const notes = useResource('/assistant/notes', { params: OPEN_ONLY })
  const resolve = useAction((n) => api.put(`/assistant/notes/${n.id}/status`, { status: 'RESOLVED' }), { onSuccess: notes.reload })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-ink-600">
          كل المتابعات المفتوحة. لإضافة ملاحظة جديدة افتح ملف الطالب من صفحة <Link to="/app/students" className="font-semibold text-brand-700 underline hover:text-brand-800">الطلاب</Link>.
        </p>
        {notes.data && <p className="tabular text-sm text-ink-600" role="status">{fmtNum(notes.data.length)} متابعة مفتوحة</p>}
      </div>
      <Notice tone="danger">{resolve.error}</Notice>
      <DataTable caption="المتابعات المفتوحة" columns={noteColumns({ onResolve: resolve.run, pending: resolve.pending })} rows={notes.data || []}
        loading={notes.loading} error={notes.error} onRetry={notes.reload} topic="messages" empty={{ title: 'مفيش متابعات مفتوحة' }} />
    </div>
  )
}
