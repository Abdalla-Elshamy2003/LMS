import { Link } from 'react-router-dom'
import { Avatar, ProgressBar, Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { ACADEMIC_STATUS } from '../../lib/format'
import { ACADEMIC_TONE } from './dashboard.config'

const pct = (n) => `${Math.round(n)}٪`

function StudentLink({ student, color }) {
  return (
    <Link to={`/app/students/${student.id}`} className="flex min-h-[44px] items-center gap-3 font-semibold text-ink-900 hover:text-brand-700">
      <Avatar name={student.name} size={32} color={color} />
      <span className="min-w-0 truncate">{student.name}</span>
    </Link>
  )
}

const RANKED_COLUMNS = [
  {
    key: 'rank', header: '#', className: 'w-12',
    cell: (s) => (
      <span className={`tabular grid h-7 w-7 place-items-center rounded-lg text-xs font-bold ${s.rank === 1 ? 'bg-sun-100 text-sun-800' : 'bg-ink-100 text-ink-600'}`}>{s.rank}</span>
    ),
  },
  { key: 'name', header: 'الطالب', primary: true, cell: (s) => <StudentLink student={s} /> },
  {
    key: 'overallPercent', header: 'المعدل', align: 'end',
    cell: (s) => (
      <span className="flex items-center justify-end gap-2">
        <span className="hidden w-16 sm:block"><ProgressBar value={s.overallPercent} label={`معدل ${s.name}`} /></span>
        <b className="tabular text-ink-900">{pct(s.overallPercent)}</b>
      </span>
    ),
  },
]

const FOLLOW_UP_COLUMNS = [
  { key: 'name', header: 'الطالب', primary: true, cell: (s) => <StudentLink student={s} color="bg-ink-700" /> },
  { key: 'rates', header: 'الحضور · المعدل', cell: (s) => <span className="tabular whitespace-nowrap text-xs text-ink-600">{pct(s.attendanceRate)} · {pct(s.overallPercent)}</span> },
  {
    key: 'academicStatus', header: 'الحالة',
    cell: (s) => (ACADEMIC_STATUS[s.academicStatus] ? <Tag tone={ACADEMIC_TONE[s.academicStatus]}>{ACADEMIC_STATUS[s.academicStatus].label}</Tag> : '—'),
  },
]

/** Top performers, ranked, each opening the student's profile. */
export function RankedStudents({ students, empty }) {
  return (
    <DataTable caption="الأعلى أداءً" columns={RANKED_COLUMNS} rows={students.map((s, i) => ({ ...s, rank: i + 1 }))}
      topic="students" empty={empty} dense minWidth="min-w-full" maxHeight={null} />
  )
}

/** Students flagged by their academic status, with the two figures that explain why. */
export function FollowUpStudents({ students, empty }) {
  return (
    <DataTable caption="طلاب بحاجة لمتابعة" columns={FOLLOW_UP_COLUMNS} rows={students}
      topic="students" empty={empty} dense minWidth="min-w-full" maxHeight={null} />
  )
}
