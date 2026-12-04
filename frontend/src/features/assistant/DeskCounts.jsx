import { Link } from 'react-router-dom'
import { fmtNum } from '../../lib/format'
import { Tag } from '../../components/ui'
import { DESK_COUNTS } from './desk.config'

const CELL = 'flex h-full w-full flex-col items-start gap-2 bg-white p-4 text-start transition-colors hover:bg-brand-50 focus-visible:outline-offset-[-3px]'

/** The six figures waiting today, as one strip. Each figure opens the place it comes from. */
export default function DeskCounts({ counts, onTab }) {
  return (
    <ul aria-label="ما ينتظر اليوم" className="card grid grid-cols-2 gap-px overflow-hidden bg-ink-100 sm:grid-cols-3 xl:grid-cols-6">
      {DESK_COUNTS.map(({ key, label, icon: Icon, to, tab, warnKey }) => {
        const warn = warnKey ? counts[warnKey] : 0
        const body = (
          <>
            <span className="flex items-center gap-2 text-sm font-semibold text-ink-600">
              <Icon size={16} aria-hidden="true" className="shrink-0 text-brand-600" />{label}
            </span>
            <span className="mt-auto flex flex-wrap items-center gap-2">
              <span className="tabular font-display text-3xl font-extrabold leading-none text-ink-900">{fmtNum(counts[key])}</span>
              {warn > 0 && <Tag tone="danger">{fmtNum(warn)} متأخرة</Tag>}
            </span>
          </>
        )
        return (
          <li key={key}>
            {to
              ? <Link to={to} className={CELL}>{body}</Link>
              : <button type="button" onClick={() => onTab(tab)} className={CELL}>{body}</button>}
          </li>
        )
      })}
    </ul>
  )
}
