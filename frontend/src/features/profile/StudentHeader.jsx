import { Phone, Mail, School, IdCard, GraduationCap, UserCheck } from 'lucide-react'
import { HeroFact } from '../../components/ui'
import { RateRing } from '../_shared'
import PageHero from '../../components/shell/PageHero'
import { ACADEMIC_STATUS, STUDENT_STATUS } from '../../lib/format'
import { SUMMARY_RINGS } from './studentProfile.config'

/** The page header: the student's name, code and standing, with the page's actions. */
export function StudentHero({ detail, group, actions }) {
  const s = detail.summary
  const academic = ACADEMIC_STATUS[s.academicStatus] || {}
  const status = STUDENT_STATUS[s.status] || {}
  return (
    <PageHero title={s.fullName} description={detail.school || s.grade || undefined} group={group} actions={actions}>
      <HeroFact icon={IdCard} label="الكود" value={<bdi dir="ltr">{s.code}</bdi>} />
      {academic.label && <HeroFact icon={GraduationCap} label="المستوى" value={academic.label} />}
      {status.label && <HeroFact icon={UserCheck} label="الحالة" value={status.label} />}
    </PageHero>
  )
}

/** How to reach the student, and the four headline rates. */
export default function StudentHeader({ detail }) {
  const s = detail.summary
  return (
    <section className="card p-5 sm:p-6" aria-label="بيانات الطالب ونسبه">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-600">
        <li className="inline-flex items-center gap-1.5"><School size={15} aria-hidden="true" /><span className="sr-only">المدرسة</span>{detail.school || s.grade || '—'}</li>
        {s.phone && <li className="inline-flex items-center gap-1.5"><Phone size={15} aria-hidden="true" /><span className="sr-only">الهاتف</span><bdi dir="ltr">{s.phone}</bdi></li>}
        {s.email && <li className="inline-flex min-w-0 items-center gap-1.5"><Mail size={15} aria-hidden="true" /><span className="sr-only">البريد</span><bdi dir="ltr" className="truncate">{s.email}</bdi></li>}
      </ul>

      <ul className="mt-5 grid grid-cols-2 gap-4 border-t border-ink-100 pt-5 sm:grid-cols-4">
        {SUMMARY_RINGS.map((ring) => (
          <li key={ring.key} className="flex flex-col items-center gap-2">
            <RateRing value={s[ring.key]} color={ring.color} />
            <p className="text-xs font-semibold text-ink-600">{ring.label}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
