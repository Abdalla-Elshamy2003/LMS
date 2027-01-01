import { Link } from 'react-router-dom'
import { Plus, ShieldAlert } from 'lucide-react'
import { Avatar, EmptyState, Section } from '../../components/ui'
import { RISK_LEVEL } from '../../lib/format'

/** Why the student is flagged. Hidden when there is no risk. */
export function RiskPanel({ risk }) {
  if (!risk || risk.level === 'NONE') return null
  const level = RISK_LEVEL[risk.level] || {}
  return (
    <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ShieldAlert size={18} className="text-rose-700" aria-hidden="true" />
        <h2 className="section-title">تقييم المخاطر</h2>
        <span className={`chip ms-auto ${level.color || ''}`}>{level.label}</span>
      </div>
      <ul className="list-disc space-y-1.5 ps-5 text-sm text-ink-700 marker:text-rose-500">
        {risk.reasons.map((reason, i) => <li key={i}>{reason}</li>)}
      </ul>
    </section>
  )
}

export function GuardiansPanel({ guardians, onAdd }) {
  return (
    <Section title="أولياء الأمور"
      action={onAdd && <button type="button" onClick={onAdd} className="btn-soft"><Plus size={16} aria-hidden="true" />ضيف ولي أمر</button>}>
      {guardians.length === 0 ? <EmptyState compact topic="students" title="لا يوجد ولي أمر مرتبط بهذا الطالب." /> : (
        <ul className="space-y-3">
          {guardians.map((g) => (
            <li key={g.id} className="flex items-center gap-3">
              <Avatar name={g.fullName} size={38} color="bg-mint-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink-800">{g.fullName}</p>
                <p className="text-xs text-ink-500">{g.phone ? <bdi dir="ltr">{g.phone}</bdi> : g.relation}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

export function EnrollmentsPanel({ enrollments }) {
  return (
    <Section title="الكورسات المسجّلة">
      {enrollments.length === 0 ? <EmptyState compact topic="courses" title="غير مسجَّل في أي كورس بعد." /> : (
        <ul className="space-y-2">
          {enrollments.map((e) => (
            <li key={e.id}>
              <Link to={`/app/courses/${e.courseId}`} className="flex min-h-[44px] items-center rounded-xl border border-ink-200 px-4 py-2.5 text-sm font-semibold text-ink-800 transition hover:border-brand-300 hover:bg-brand-50">{e.courseTitle}</Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
