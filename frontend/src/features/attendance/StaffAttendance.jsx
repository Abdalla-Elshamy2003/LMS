import { useState } from 'react'
import { CalendarCheck, Lock, LockOpen, Pencil, Plus, QrCode, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { fmtDateTime, fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Field, Section, Tag } from '../../components/ui'
import { ConfirmDialog, CourseSelect, DataTable, FilterBar, Notice, Pagination, useDebounced } from '../_shared'
import RosterModal from './RosterModal'
import QrModal from './QrModal'
import SessionFormModal from './SessionFormModal'
import TodaySessions from './TodaySessions'
import { SESSION_STATE } from './attendance.config'

const PAGE_SIZE = 20
const NO_FILTERS = { q: '', courseId: '', from: '', to: '' }
const COUNT_TONES = { present: 'text-emerald-800', late: 'text-amber-800', absent: 'text-rose-800' }

const countColumn = (key, header) => ({
  key, header, align: 'center', cell: (s) => <span className={`tabular font-semibold ${COUNT_TONES[key]}`}>{fmtNum(s[key])}</span>,
})

const sessionColumns = (showTeacher) => [
  {
    key: 'title', header: 'الحصة', primary: true, cell: (s) => (
      <div className="min-w-0 sm:min-w-[180px]">
        <p className="font-semibold text-ink-900">{s.title}</p>
        <p className="text-xs text-ink-600">{[s.courseTitle, s.groupName].filter(Boolean).join(' · ')}</p>
      </div>
    ),
  },
  ...(showTeacher ? [{ key: 'teacherName', header: 'المدرس' }] : []),
  { key: 'scheduledStart', header: 'الموعد', className: 'whitespace-nowrap', cell: (s) => fmtDateTime(s.scheduledStart) },
  { key: 'status', header: 'الحالة', cell: (s) => { const t = SESSION_STATE[s.status] || SESSION_STATE.SCHEDULED; return <Tag tone={t.tone}>{t.label}</Tag> } },
  countColumn('present', 'حاضر'), countColumn('late', 'متأخر'), countColumn('absent', 'غائب'),
]

/** Staff workspace: start today's classes, take attendance by hand or by QR, and manage every session. */
export default function StaffAttendance() {
  const { user } = useAuth()
  const showTeacher = user.role !== 'TEACHER'
  const [filters, setFilters] = useState(NO_FILTERS)
  const [page, setPage] = useState(0)
  const [dialog, setDialog] = useState(null) // { kind: 'form' | 'roster' | 'qr' | 'delete', session }
  const [message, setMessage] = useState('')
  const q = useDebounced(filters.q, 300)
  const courses = useResource('/attendance/courses', { initial: [] })
  const today = useResource('/attendance/today')
  const sessions = useResource('/attendance/sessions', {
    params: { q: q || undefined, courseId: filters.courseId || undefined, from: filters.from || undefined, to: filters.to || undefined, page, size: PAGE_SIZE },
  })
  const data = sessions.data
  const filtered = Object.values(filters).some(Boolean)
  const reload = () => { today.reload(); sessions.reload() }
  const done = (text) => { setDialog(null); setMessage(text); reload() }
  const open = (kind) => (session) => { setMessage(''); setDialog({ kind, session }) }

  const toggle = useAction((s) => api.put(`/attendance/sessions/${s.id}/status`, { status: s.status === 'CLOSED' ? 'OPEN' : 'CLOSED' }), {
    onSuccess: (s) => done(s.status === 'CLOSED' ? 'الحصة اتقفلت، والرمز بطل يشتغل' : 'الحصة اتفتحت تاني'),
  })
  const remove = useAction((s) => api.delete(`/attendance/sessions/${s.id}`, { params: { withRecords: s.total > 0 } }), { onSuccess: () => done('الحصة اتمسحت') })

  const set = (key) => (value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(0) }
  const addButton = <button type="button" onClick={() => open('form')(null)} className="btn-primary"><Plus size={17} aria-hidden="true" />حصة جديدة</button>
  const target = dialog?.session

  return (
    <div className="space-y-5">
      <Notice tone="success">{message}</Notice>
      <Notice tone="danger">{toggle.error}</Notice>
      <TodaySessions resource={today} showTeacher={showTeacher} addButton={addButton} onRoster={open('roster')} onQr={open('qr')}
        onStarted={(session) => { reload(); open('roster')(session) }} />

      <Section title="كل الحصص">
        <div className="space-y-4">
          <FilterBar search={{ value: filters.q, onChange: set('q'), label: 'ابحث بعنوان الحصة', placeholder: 'ابحث بعنوان الحصة' }}
            count={data ? `${fmtNum(data.totalElements)} حصة` : null} active={filtered} onClear={() => { setFilters(NO_FILTERS); setPage(0) }}>
            <CourseSelect courses={courses.data} value={filters.courseId} onChange={set('courseId')} allLabel="كل الكورسات" className="w-full sm:w-64" />
            <Field label="من يوم">{(p) => <input {...p} type="date" className="input" value={filters.from} max={filters.to || undefined} onChange={(e) => set('from')(e.target.value)} />}</Field>
            <Field label="لحد يوم">{(p) => <input {...p} type="date" className="input" value={filters.to} min={filters.from || undefined} onChange={(e) => set('to')(e.target.value)} />}</Field>
          </FilterBar>

          <DataTable caption="حصص الحضور" columns={sessionColumns(showTeacher)} rows={data?.content} loading={sessions.loading} error={sessions.error}
            onRetry={sessions.reload} topic={filtered ? 'search' : 'attendance'} pageSize={null} maxHeight={null}
            empty={filtered ? { title: 'مفيش حصص بالمواصفات دي', hint: 'جرّب فترة أو كورس تاني.' }
              : { title: 'لسه مفيش حصص', hint: 'ابدأ حصة من جدول النهارده، أو ضيف واحدة جديدة.', action: addButton }}
            rowActions={(s) => [
              { label: 'كشف الحضور', icon: CalendarCheck, onClick: () => open('roster')(s) },
              { label: 'رمز الحضور', icon: QrCode, hidden: s.status === 'CLOSED', onClick: () => open('qr')(s) },
              { label: 'تعديل', icon: Pencil, onClick: () => open('form')(s) },
              { label: s.status === 'CLOSED' ? 'افتحها تاني' : 'اقفل الحصة', icon: s.status === 'CLOSED' ? LockOpen : Lock, disabled: toggle.pending, onClick: () => { setMessage(''); toggle.run(s) } },
              { label: 'مسح', icon: Trash2, danger: true, onClick: () => { remove.clearError(); open('delete')(s) } },
            ]} />
          {data?.totalPages > 1 && <Pagination page={page} totalPages={data.totalPages} onChange={setPage} summary={`${fmtNum(data.totalElements)} حصة`} />}
        </div>
      </Section>

      {dialog?.kind === 'form' && (
        <SessionFormModal session={target} courses={courses.data} onClose={() => setDialog(null)}
          onSaved={() => done(target ? 'التعديل اتحفظ' : 'الحصة اتضافت')} />
      )}
      {dialog?.kind === 'roster' && <RosterModal session={target} onClose={() => setDialog(null)} onSaved={() => done('الحضور اتحفظ')} />}
      {dialog?.kind === 'qr' && <QrModal session={target} onClose={() => { setDialog(null); reload() }} />}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog title={`تمسح «${target.title}»؟`} confirmLabel="امسح الحصة" pending={remove.pending} error={remove.error}
          onConfirm={() => remove.run(target)} onClose={() => setDialog(null)}>
          <p>{target.total > 0
            ? `متسجل فيها حضور ${fmtNum(target.total)} طالب، وهيتمسح معاها وتتغيّر نسب حضورهم. مفيش رجوع بعد المسح.`
            : 'مفيش حضور متسجل فيها. مفيش رجوع بعد المسح.'}</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
