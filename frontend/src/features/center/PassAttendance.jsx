import { CheckCircle2, XCircle } from 'lucide-react'
import { Section, Tag } from '../../components/ui'
import { Figure } from './centerUi'
import { fmtDay, num } from './centerUtils'

const PRESENCE = {
  true: { tone: 'success', icon: CheckCircle2, label: 'حضر' },
  false: { tone: 'danger', icon: XCircle, label: 'غاب' },
}

/** How many sessions the student came to and missed, and the latest ones day by day. */
export default function PassAttendance({ pass }) {
  const total = pass.attended + pass.missed
  const pct = total ? Math.round((pass.attended / total) * 100) : 0
  return (
    <Section title="الحضور" action={total > 0 && <span className="font-display text-lg font-bold text-brand-700">{num(pct)}٪ حضور</span>}>
      <div className="grid grid-cols-2 gap-3">
        <Figure tone="success" label="حصة حضرها" value={num(pass.attended)} />
        <Figure tone="danger" label="حصة غابها" value={num(pass.missed)} />
      </div>
      {pass.recent.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {pass.recent.map((s) => {
            const { tone, icon, label } = PRESENCE[Boolean(s.present)]
            return <li key={s.date}><Tag tone={tone} icon={icon}><span className="sr-only">{label}:</span> {fmtDay(s.date)}</Tag></li>
          })}
        </ul>
      )}
    </Section>
  )
}
