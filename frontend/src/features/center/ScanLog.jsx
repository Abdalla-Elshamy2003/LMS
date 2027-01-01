import DataTable from '../_shared/DataTable'
import { outcomeOf } from './scanOutcome'
import { fmtClock } from './centerUtils'

const PAID_LABEL = { true: ['اتدفع', 'text-emerald-800'], false: ['لسه', 'text-amber-800'] }

const COLUMNS = [
  {
    key: 'student', header: 'الطالب', primary: true,
    cell: (r) => {
      const { label, logIcon: Icon, text } = outcomeOf(r)
      return (
        <span className="flex min-w-0 items-center gap-2">
          <Icon size={17} className={`shrink-0 ${text}`} aria-hidden="true" />
          <span className="sr-only">{label}:</span>
          <b className="truncate font-semibold text-ink-900">{r.student.name}</b>
        </span>
      )
    },
  },
  { key: 'teacher', header: 'المدرس', cell: (r) => <span className="text-xs text-ink-600">{r.student.teacherName}</span> },
  {
    key: 'paid', header: 'الدفع',
    cell: (r) => {
      if (!(Number(r.amount) > 0)) return <span className="text-xs text-ink-400">—</span>
      const [paidLabel, paidTone] = PAID_LABEL[Boolean(r.paid)]
      return <span className={`text-xs font-bold ${paidTone}`}>{paidLabel}</span>
    },
  },
  { key: 'at', header: 'الساعة', cell: (r) => <span className="tabular text-xs text-ink-600">{fmtClock(r.at)}</span> },
]

/** The last cards scanned in this sitting, newest first. */
export default function ScanLog({ log }) {
  if (log.length === 0) return null
  return (
    <section className="space-y-3" aria-labelledby="scan-log-title">
      <h2 id="scan-log-title" className="section-title">آخر اللي اتمسحوا</h2>
      <DataTable caption="آخر اللي اتمسحوا" columns={COLUMNS} rows={log} rowKey={(r) => r.key} topic="attendance" dense minWidth="min-w-[26rem]" />
    </section>
  )
}
