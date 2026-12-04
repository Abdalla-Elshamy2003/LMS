import { Link } from 'react-router-dom'
import { ArrowLeft, ClipboardCheck } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { fmtNum } from '../../lib/format'
import { DESK_COUNTS } from './desk.config'

/** A compact "what is waiting today" strip for the teacher / assistant home page; hides itself if the desk cannot load. */
export default function DeskSummary() {
  const { data: counts } = useResource('/assistant/desk', { select: (desk) => desk.counts })
  if (!counts) return null
  return (
    <Link to="/app/assistant" className="card-interactive block p-5">
      <div className="mb-3 flex items-center gap-2">
        <ClipboardCheck size={18} aria-hidden="true" className="text-brand-600" />
        <h3 className="section-title">مكتب اليوم</h3>
        <span className="ms-auto inline-flex items-center gap-1 text-xs font-semibold text-brand-700">افتح المكتب <ArrowLeft size={14} aria-hidden="true" /></span>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {DESK_COUNTS.map(({ key, short }) => (
          <div key={key} className="flex flex-col-reverse rounded-xl bg-ink-50 px-3 py-2.5">
            <dt className="text-xs font-semibold text-ink-600">{short}</dt>
            <dd className="tabular font-display text-2xl font-extrabold text-ink-900">{fmtNum(counts[key])}</dd>
          </div>
        ))}
      </dl>
    </Link>
  )
}
