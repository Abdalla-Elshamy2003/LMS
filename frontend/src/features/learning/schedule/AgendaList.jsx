import { Link } from 'react-router-dom'
import { ArrowLeft, ClipboardList, FileQuestion } from 'lucide-react'
import { agendaKind, dateTime } from './schedule.config'

const KIND_STYLE = {
  EXAM: { icon: FileQuestion, tile: 'bg-grape-50 text-grape-700' },
  HOMEWORK: { icon: ClipboardList, tile: 'bg-sun-50 text-sun-700' },
}

/** Upcoming hand-ins and exams; each row opens the page where it is done. */
export default function AgendaList({ items, columns = false }) {
  return (
    <ul className={columns ? 'grid gap-3 md:grid-cols-2' : 'divide-y divide-ink-100'}>
      {items.map((item) => {
        const kind = agendaKind(item.kind)
        const { icon: Icon, tile } = KIND_STYLE[item.kind] || KIND_STYLE.HOMEWORK
        return (
          <li key={`${item.kind}-${item.id}`}>
            <Link to={kind.to}
              className={`group flex min-h-[56px] items-center gap-3 transition ${columns ? 'rounded-2xl border border-ink-200 p-4 hover:border-brand-300 hover:bg-brand-50/50' : 'py-3 hover:text-brand-700'}`}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tile}`}><Icon size={19} aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm font-bold text-ink-900 group-hover:text-brand-700">{item.title}</b>
                <span className="block truncate text-xs text-ink-500">{kind.label} · {item.subject}</span>
                <span className="tabular block text-xs font-semibold text-ink-600">{dateTime(item.at)}</span>
              </span>
              <ArrowLeft size={16} className="shrink-0 text-ink-400" aria-hidden="true" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
