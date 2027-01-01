import { useMemo, useState } from 'react'
import { CalendarCheck } from 'lucide-react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { fmtNum } from '../../lib/format'
import { Modal } from '../../components/ui'
import { ConfirmDialog, DataTable, FilterBar, Ltr, Notice, PendingButton } from '../_shared'
import StatusPicker from './StatusPicker'
import { rosterChanges } from './sessionForm'

const NO_ROWS = []

/** The detail a status may carry: how late, or why excused. */
function StatusDetail({ row, onChange }) {
  if (row.status === 'LATE') {
    return (
      <label className="mt-2 flex items-center gap-2 text-xs text-ink-600">اتأخر
        <input type="number" inputMode="numeric" min="0" max="600" className="input w-20" value={row.lateMinutes || ''} placeholder="0"
          aria-label={`دقايق تأخير ${row.studentName}`} onChange={(e) => onChange({ lateMinutes: Math.min(600, Math.max(0, Math.trunc(Number(e.target.value)) || 0)) })} /> دقيقة
      </label>
    )
  }
  if (row.status === 'EXCUSED') {
    return <input type="text" maxLength={300} className="input mt-2 max-w-xs" value={row.reason || ''} placeholder="سبب العذر (اختياري)"
      aria-label={`سبب عذر ${row.studentName}`} onChange={(e) => onChange({ reason: e.target.value })} />
  }
  return null
}

/** Marks a session's roster by hand: each student's status, or everyone at once. Only what changed is sent. */
export default function RosterModal({ session, onClose, onSaved }) {
  const roster = useResource(`/attendance/sessions/${session.id}/roster`)
  const saved = roster.data || NO_ROWS
  const [edits, setEdits] = useState({})
  const [q, setQ] = useState('')
  const [leaving, setLeaving] = useState(false)
  const save = useAction((rows) => api.post(`/attendance/sessions/${session.id}/mark`, { rows }), { onSuccess: onSaved })

  const rows = useMemo(() => saved.map((r) => ({ ...r, ...edits[r.studentId] })), [saved, edits])
  const changes = useMemo(() => rosterChanges(saved, rows), [saved, rows])
  const shown = rows.filter((r) => !q.trim() || r.studentName.includes(q.trim()) || r.code.toLowerCase().includes(q.trim().toLowerCase()))
  const newlyAbsent = changes.filter((c) => c.status === 'ABSENT' && saved.find((r) => r.studentId === c.studentId)?.status !== 'ABSENT').length

  const edit = (studentId, patch) => setEdits((all) => ({ ...all, [studentId]: { ...all[studentId], ...patch } }))
  // A status is set together with its detail, so switching away from "late" does not leave minutes behind.
  const setStatus = (r, status) => edit(r.studentId, { status, lateMinutes: 0, reason: '' })
  // "All" means everyone still waiting for a status: what was already recorded one by one stays.
  const markRest = (status) => setEdits((all) => Object.fromEntries(rows.map((r) => [r.studentId, r.status === 'UNMARKED' ? { status } : all[r.studentId]])))
  const unmarked = rows.filter((r) => r.status === 'UNMARKED').length
  const close = () => (changes.length && !save.pending ? setLeaving(true) : onClose())

  const columns = [
    { key: 'studentName', header: 'الطالب', primary: true, sortable: true, cell: (r) => <span className="font-semibold text-ink-900">{r.studentName}</span> },
    { key: 'code', header: 'الكود', cell: (r) => (r.code ? <Ltr>{r.code}</Ltr> : '—') },
    {
      key: 'status', header: 'الحالة', primary: true,
      cell: (r) => <><StatusPicker name={r.studentName} value={r.status} onChange={(status) => setStatus(r, status)} /><StatusDetail row={r} onChange={(patch) => edit(r.studentId, patch)} /></>,
    },
  ]

  return (
    <>
      <Modal open onClose={close} title={`الحضور — ${session.title}`} description={session.groupName ? `مجموعة ${session.groupName}` : undefined} size="lg" icon={CalendarCheck} tone="mint"
        footer={(
          <>
            <PendingButton form="roster-form" pending={save.pending} disabled={!changes.length}>{changes.length ? `احفظ (${fmtNum(changes.length)})` : 'حفظ الحضور'}</PendingButton>
            <button type="button" onClick={close} className="btn-ghost">{changes.length ? 'إلغاء' : 'قفل'}</button>
            {newlyAbsent > 0 && <p className="text-xs text-ink-600">أولياء أمور {fmtNum(newlyAbsent)} طالب هيوصلهم تنبيه غياب.</p>}
          </>
        )}>
        <form id="roster-form" onSubmit={(e) => { e.preventDefault(); save.run(changes) }} className="space-y-3">
          <Notice tone="danger">{save.error}</Notice>
          {rows.length > 0 && (
            <FilterBar search={{ value: q, onChange: setQ, label: 'ابحث عن طالب في الكشف', placeholder: 'ابحث بالاسم أو الكود' }}
              count={unmarked ? `لسه ${fmtNum(unmarked)} من غير تسجيل` : 'الكشف كامل'}
              actions={unmarked > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => markRest('PRESENT')} className="btn-ghost">الباقي حاضر</button>
                  <button type="button" onClick={() => markRest('ABSENT')} className="btn-ghost">الباقي غايب</button>
                </div>
              )} />
          )}
          <DataTable caption={`كشف حضور ${session.title}`} columns={columns} rows={shown} rowKey={(r) => r.studentId} dense maxHeight={null} topic={q ? 'search' : 'students'}
            loading={roster.loading} error={roster.error} onRetry={roster.reload}
            empty={q ? { title: 'مفيش طالب بالاسم ده في الكشف' }
              : { title: 'مفيش طلاب في كشف الحصة', hint: session.groupName ? 'ضيف طلاب للمجموعة من صفحة الجدول.' : 'الطلاب بيظهروا هنا أول ما يشتركوا في الكورس.' }} />
        </form>
      </Modal>
      {leaving && (
        <ConfirmDialog title="تقفل من غير حفظ؟" confirmLabel="اقفل من غير حفظ" cancelLabel="كمّل التسجيل" onConfirm={onClose} onClose={() => setLeaving(false)}>
          <p>عندك {fmtNum(changes.length)} تغيير لسه ما اتحفظوش.</p>
        </ConfirmDialog>
      )}
    </>
  )
}
