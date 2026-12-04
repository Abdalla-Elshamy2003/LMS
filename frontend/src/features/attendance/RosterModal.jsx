import { CalendarCheck } from 'lucide-react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { Modal } from '../../components/ui'
import { DataTable, Ltr, Notice, PendingButton } from '../_shared'
import StatusPicker from './StatusPicker'

const marked = (rows) => rows.filter((r) => r.status && r.status !== 'UNMARKED')
  .map((r) => ({ studentId: r.studentId, status: r.status, lateMinutes: r.lateMinutes || 0 }))

/** Marks a session's roster by hand: each student's status, or everyone at once. `onClose` also runs after a save. */
export default function RosterModal({ session, onClose }) {
  const roster = useResource(`/attendance/sessions/${session.id}/roster`)
  const save = useAction((rows) => api.post(`/attendance/sessions/${session.id}/mark`, { rows: marked(rows) }), { onSuccess: () => onClose() })
  const rows = roster.data || []

  const setStatus = (studentId, status) => roster.setData((rs) => rs.map((r) => (r.studentId === studentId ? { ...r, status } : r)))
  const markAll = (status) => roster.setData((rs) => rs.map((r) => ({ ...r, status })))
  const submit = (e) => { e.preventDefault(); save.run(rows) }

  const columns = [
    { key: 'studentName', header: 'الطالب', primary: true, sortable: true, cell: (r) => <span className="font-semibold text-ink-900">{r.studentName}</span> },
    { key: 'code', header: 'الكود', cell: (r) => (r.code ? <Ltr>{r.code}</Ltr> : '—') },
    { key: 'status', header: 'الحالة', primary: true, cell: (r) => <StatusPicker name={r.studentName} value={r.status} onChange={(status) => setStatus(r.studentId, status)} /> },
  ]

  return (
    <Modal open onClose={onClose} title={`الحضور — ${session.title}`} size="lg" icon={CalendarCheck} tone="mint"
      footer={(
        <>
          <PendingButton form="roster-form" pending={save.pending} disabled={!roster.data}>حفظ الحضور</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="roster-form" onSubmit={submit} className="space-y-3">
        {rows.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => markAll('PRESENT')} className="btn-ghost">تحديد الكل حاضر</button>
            <button type="button" onClick={() => markAll('ABSENT')} className="btn-ghost">تحديد الكل غائب</button>
          </div>
        )}
        <DataTable caption={`كشف حضور ${session.title}`} columns={columns} rows={rows} rowKey={(r) => r.studentId} dense maxHeight={null} topic="students"
          loading={roster.loading} error={roster.error} onRetry={roster.reload}
          empty={{ title: 'لا يوجد طلاب في كشف هذه الجلسة' }} />
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
