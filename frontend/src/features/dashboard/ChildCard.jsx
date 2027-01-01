import { Link } from 'react-router-dom'
import { BookOpen, Download } from 'lucide-react'
import { Avatar, Card, ProgressBar, Spinner, Tag } from '../../components/ui'
import { ACADEMIC_STATUS, fmtRate } from '../../lib/format'
import { ACADEMIC_TONE } from './dashboard.config'

const RATES = [
  { key: 'overallPercent', label: 'المعدل' },
  { key: 'attendanceRate', label: 'الحضور' },
  { key: 'homeworkRate', label: 'الواجبات' },
]
const COUNTS = [
  { key: 'enrollments', label: 'كورس' },
  { key: 'exams', label: 'امتحان' },
  { key: 'homework', label: 'واجب' },
]

/** One child: status, the three rates, how much they have on, and the two actions a parent takes. */
export default function ChildCard({ child: c, detail, exporting, onOpen, onExport }) {
  const status = ACADEMIC_STATUS[c.academicStatus]
  return (
    <Card as="article" mark ink="mint" padding="p-5">
      <Link to={`/app/students/${c.id}`} className="group block">
        <div className="flex items-center gap-3">
          <Avatar name={c.fullName} size={52} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-lg font-bold text-ink-900 group-hover:text-brand-700">{c.fullName}</h3>
            <p className="text-xs text-ink-500"><bdi dir="ltr">{c.code}</bdi> · {c.grade}</p>
          </div>
          {status && <Tag tone={ACADEMIC_TONE[c.academicStatus]}>{status.label}</Tag>}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          {RATES.map((r) => (
            <div key={r.key}>
              <p className="tabular font-display text-lg font-bold text-ink-900">{fmtRate(c[r.key])}</p>
              {c[r.key] != null && <ProgressBar value={c[r.key]} className="mt-1" label={`${r.label}: ${c.fullName}`} />}
              <p className="mt-1 text-xs text-ink-500">{r.label}</p>
            </div>
          ))}
        </div>
      </Link>

      <div className="mt-4 grid grid-cols-3 divide-x divide-x-reverse divide-ink-200 border-y border-ink-100 py-2.5 text-center">
        {COUNTS.map((n) => (
          <div key={n.key}>
            <p className="tabular font-display text-base font-bold text-ink-900">{detail?.[n.key] ? detail[n.key].length : '—'}</p>
            <p className="text-xs text-ink-500">{n.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onOpen} className="btn-soft flex-1"><BookOpen size={16} aria-hidden="true" /> عرض التفاصيل</button>
        <button type="button" onClick={onExport} disabled={exporting} aria-label={`تنزيل تقرير ${c.fullName} PDF`} className="btn-ghost px-3.5">
          {exporting ? <Spinner className="h-4 w-4 border-ink-300 border-t-ink-600" /> : <Download size={16} aria-hidden="true" />}
        </button>
      </div>
    </Card>
  )
}
