import { Panel } from './centerUi'
import { outcomeOf } from './scanOutcome'
import { fmtClock } from './centerUtils'

const PAID_LABEL = { true: ['دفع', 'text-emerald-800'], false: ['لسه', 'text-amber-800'] }

/** The last cards scanned in this sitting, newest first. */
export default function ScanLog({ log }) {
  if (log.length === 0) return null
  return (
    <Panel title="آخر اللي اتمسحوا">
      <ul className="divide-y divide-ink-100">
        {log.map((r) => {
          const { label, logIcon: Icon, text } = outcomeOf(r)
          const [paidLabel, paidTone] = PAID_LABEL[Boolean(r.paid)]
          return (
            <li key={r.key} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
              <span className="flex min-w-0 items-center gap-2">
                <Icon size={17} className={`shrink-0 ${text}`} aria-hidden="true" />
                <span className="sr-only">{label}:</span>
                <b className="truncate font-semibold text-ink-900">{r.student.name}</b>
                <span className="truncate text-xs text-ink-600">{r.student.teacherName}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 text-xs">
                {Number(r.amount) > 0 && <span className={`font-bold ${paidTone}`}>{paidLabel}</span>}
                <span className="tabular text-ink-600">{fmtClock(r.at)}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}
