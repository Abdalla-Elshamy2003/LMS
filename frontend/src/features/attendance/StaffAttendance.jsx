import { useId, useMemo, useState } from 'react'
import { CalendarCheck, QrCode } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { fmtDateTime, fmtNum } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { DataTable, FilterBar, FilterSelect } from '../_shared'
import RosterModal from './RosterModal'
import QrModal from './QrModal'
import { TEACHING_ROLES, filterSessions, uniqueOptions } from './attendance.config'

const NO_SESSIONS = []
const NO_FILTERS = { subject: '', teacherName: '', date: '' }
const COUNT_TONES = { present: 'text-emerald-800', late: 'text-amber-800', absent: 'text-rose-800' }

const countColumn = (key, header) => ({
  key, header, align: 'center', sortable: true, cell: (s) => <span className={`font-semibold ${COUNT_TONES[key]}`}>{fmtNum(s[key])}</span>,
})

const sessionColumns = ({ showTeacher, onRoster, onQr }) => [
  {
    key: 'title', header: 'الجلسة', primary: true, sortable: true, cell: (s) => (
      <div className="min-w-[180px]"><p className="font-semibold text-ink-900">{s.title}</p><p className="text-xs text-ink-600">{s.courseTitle}</p></div>
    ),
  },
  ...(showTeacher ? [{ key: 'teacherName', header: 'المدرس', sortable: true }] : []),
  { key: 'scheduledStart', header: 'الموعد', sortable: true, className: 'whitespace-nowrap', cell: (s) => fmtDateTime(s.scheduledStart) },
  { key: 'total', header: 'الطلاب', align: 'center', sortable: true, cell: (s) => fmtNum(s.total) },
  countColumn('present', 'حاضر'), countColumn('late', 'متأخر'), countColumn('absent', 'غائب'),
  {
    key: 'actions', header: 'تسجيل', cell: (s) => (
      <div className="flex gap-2">
        <button type="button" onClick={() => onRoster(s)} className="btn-soft whitespace-nowrap px-3.5 text-xs"><CalendarCheck size={15} aria-hidden="true" />تسجيل الحضور</button>
        <button type="button" onClick={() => onQr(s)} aria-label={`رمز الحضور — ${s.title}`} className="btn-ghost w-11 !px-0"><QrCode size={17} aria-hidden="true" /></button>
      </div>
    ),
  },
]

function DateFilter({ value, onChange }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="sr-only">فلترة بالموعد</label>
      <input id={id} type="date" className="input min-w-[160px]" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

/** Staff workspace: every session with its counts; mark the roster by hand or show the rotating QR. */
export default function StaffAttendance() {
  const { user } = useAuth()
  const isTeacher = TEACHING_ROLES.includes(user.role)
  const sessions = useResource('/attendance/sessions')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [active, setActive] = useState(null)
  const [qr, setQr] = useState(null)

  const all = sessions.data || NO_SESSIONS
  const filtered = useMemo(() => filterSessions(all, filters), [all, filters])
  const set = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }))
  const columns = sessionColumns({ showTeacher: !isTeacher, onRoster: setActive, onQr: setQr })

  return (
    <div className="space-y-4">
      <FilterBar count={sessions.data ? `${fmtNum(filtered.length)} جلسة` : null}
        active={Boolean(filters.subject || filters.teacherName || filters.date)} onClear={() => setFilters(NO_FILTERS)}>
        {!isTeacher && (
          <>
            <FilterSelect label="المادة" value={filters.subject} onChange={set('subject')} options={uniqueOptions(all, 'subject', 'كل المواد')} />
            <FilterSelect label="المدرس" value={filters.teacherName} onChange={set('teacherName')} options={uniqueOptions(all, 'teacherName', 'كل المدرسين')} />
          </>
        )}
        <DateFilter value={filters.date} onChange={set('date')} />
      </FilterBar>

      <DataTable caption="جلسات الحضور" columns={columns} rows={filtered} loading={sessions.loading} error={sessions.error} onRetry={sessions.reload}
        topic="attendance" empty={{ title: 'لا توجد جلسات' }} />

      {active && <RosterModal session={active} onClose={() => { setActive(null); sessions.reload() }} />}
      {qr && <QrModal session={qr} onClose={() => setQr(null)} />}
    </div>
  )
}
