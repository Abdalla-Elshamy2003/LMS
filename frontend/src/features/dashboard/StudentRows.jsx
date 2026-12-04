import { Link } from 'react-router-dom'
import { Avatar, ProgressBar, Tag } from '../../components/ui'
import { ACADEMIC_STATUS } from '../../lib/format'
import { ACADEMIC_TONE } from './dashboard.config'

const pct = (n) => `${Math.round(n)}٪`
const ROW = 'flex min-h-[52px] items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-ink-50'

/** Top performers, ranked, each opening the student's profile. */
export function RankedStudents({ students }) {
  return (
    <ol className="space-y-1">
      {students.map((s, i) => (
        <li key={s.id}>
          <Link to={`/app/students/${s.id}`} className={ROW}>
            <span className={`tabular grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${i === 0 ? 'bg-sun-100 text-sun-800' : 'bg-ink-100 text-ink-600'}`}>{i + 1}</span>
            <Avatar name={s.name} size={34} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink-900">{s.name}</span>
              <ProgressBar value={s.overallPercent} className="mt-1.5" label={`معدل ${s.name}`} />
            </span>
            <span className="tabular text-sm font-bold text-ink-900">{pct(s.overallPercent)}</span>
          </Link>
        </li>
      ))}
    </ol>
  )
}

/** Students flagged by their academic status, with the two figures that explain why. */
export function FollowUpStudents({ students }) {
  return (
    <ul className="space-y-1">
      {students.map((s) => {
        const status = ACADEMIC_STATUS[s.academicStatus]
        return (
          <li key={s.id}>
            <Link to={`/app/students/${s.id}`} className={ROW}>
              <Avatar name={s.name} size={34} color="bg-ink-700" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-900">{s.name}</span>
                <span className="tabular block text-xs text-ink-500">حضور {pct(s.attendanceRate)} · معدل {pct(s.overallPercent)}</span>
              </span>
              {status && <Tag tone={ACADEMIC_TONE[s.academicStatus]}>{status.label}</Tag>}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
