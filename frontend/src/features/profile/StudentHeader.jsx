import { Phone, Mail, School, IdCard } from 'lucide-react'
import { Avatar, ProgressRing } from '../../components/ui'
import { ACADEMIC_STATUS, STUDENT_STATUS } from '../../lib/format'
import { SUMMARY_RINGS } from './studentProfile.config'

/** Who the student is, their standing, and the four headline rates. */
export default function StudentHeader({ detail }) {
  const s = detail.summary
  const academic = ACADEMIC_STATUS[s.academicStatus] || {}
  const status = STUDENT_STATUS[s.status] || {}
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={s.fullName} size={72} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="page-title">{s.fullName}</h2>
            {academic.label && <span className={`chip border ${academic.color}`}><span className={`h-1.5 w-1.5 rounded-full ${academic.dot}`} aria-hidden="true" />{academic.label}</span>}
            {status.label && <span className={`chip ${status.color}`}>{status.label}</span>}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-600">
            <li className="inline-flex items-center gap-1.5"><IdCard size={15} aria-hidden="true" /><span className="sr-only">الكود</span><bdi dir="ltr">{s.code}</bdi></li>
            <li className="inline-flex items-center gap-1.5"><School size={15} aria-hidden="true" /><span className="sr-only">المدرسة</span>{detail.school || s.grade || '—'}</li>
            {s.phone && <li className="inline-flex items-center gap-1.5"><Phone size={15} aria-hidden="true" /><span className="sr-only">الهاتف</span><bdi dir="ltr">{s.phone}</bdi></li>}
            {s.email && <li className="inline-flex min-w-0 items-center gap-1.5"><Mail size={15} aria-hidden="true" /><span className="sr-only">البريد</span><bdi dir="ltr" className="truncate">{s.email}</bdi></li>}
          </ul>
        </div>
      </div>

      <ul className="mt-6 grid grid-cols-2 gap-4 border-t border-ink-100 pt-5 sm:grid-cols-4">
        {SUMMARY_RINGS.map((ring) => (
          <li key={ring.key} className="flex flex-col items-center gap-2">
            <ProgressRing value={s[ring.key]} size={88} color={ring.color} />
            <p className="text-xs font-semibold text-ink-600">{ring.label}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
