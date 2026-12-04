import { Link } from 'react-router-dom'
import { ArrowLeft, Clock, MapPin } from 'lucide-react'
import Pinned from '../../components/board/Pinned'
import { EmptyState, ProgressBar } from '../../components/ui'
import { Money } from './centerUi'
import { fmtDay, num } from './centerUtils'

const FILL = [[80, 'bg-emerald-500'], [40, 'bg-brand-600'], [0, 'bg-amber-500']]
const fillColor = (pct) => FILL.find(([from]) => pct >= from)[1]

/** Today's sheet, laid flat on the board: each group meeting today, how many came out of how many, and what was collected. */
export default function HomeToday({ date, groups }) {
  return (
    <Pinned as="section" magnet="sun" flat className="mt-3 p-4 pt-6 sm:p-6 sm:pt-7" aria-labelledby="center-today">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="center-today" className="font-display text-xl font-extrabold text-ink-900">حصص النهارده</h2>
          <p className="mt-0.5 text-sm text-ink-600">{fmtDay(date)}</p>
        </div>
        <Link to="/app/center/attendance" className="btn-soft btn-sm">كشف الحضور <ArrowLeft size={14} aria-hidden="true" /></Link>
      </div>

      {groups.length === 0 ? (
        <EmptyState compact topic="attendance" title="مفيش مجموعات ميعادها النهارده" hint="أي كارت يتمسح هيتسجل حضور استثنائي لمجموعته." />
      ) : (
        <ul className="mt-4 divide-y divide-ink-200">
          {groups.map((g) => {
            const pct = g.students ? Math.round((g.present / g.students) * 100) : 0
            return (
              <li key={g.groupId}>
                <Link to={`/app/center/attendance?group=${g.groupId}`}
                  className="-mx-2 block rounded-xl px-2 py-3.5 transition duration-150 hover:bg-brand-50">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-900">{g.teacherName} <span className="font-normal text-ink-600">· {g.subject}</span></p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-600">
                        <span className="inline-flex items-center gap-1"><Clock size={13} aria-hidden="true" /> {g.timeLabel}</span>
                        {g.room && <span className="inline-flex items-center gap-1"><MapPin size={13} aria-hidden="true" /> {g.room}</span>}
                        <span>{g.groupName}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-end">
                      <p className="tabular font-display text-xl font-extrabold leading-none text-ink-900">
                        {num(g.present)}<span className="text-sm font-semibold text-ink-600"> / {num(g.students)}</span>
                      </p>
                      <p className="mt-1 text-xs font-semibold text-emerald-800">اتحصّل <Money value={g.collected} /></p>
                    </div>
                  </div>
                  <ProgressBar value={pct} className="mt-3" color={fillColor(pct)} label={`حضور ${g.groupName}`} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Pinned>
  )
}
