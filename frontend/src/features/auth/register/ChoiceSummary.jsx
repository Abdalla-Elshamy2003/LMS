import { GraduationCap } from 'lucide-react'
import { Tag } from '../../../components/ui'
import { fmtMoney } from '../../../lib/format'
import { monthsLabel } from '../../../lib/subscriptions'
import { priceOf } from './registerRules'

/** What the student is signing up for: the teacher, and the course and price when one is chosen. */
export default function ChoiceSummary({ teacher, course, grade, plan }) {
  const paid = priceOf(course) > 0
  return (
    <div className="mt-5 flex items-center gap-3 rounded-2xl border border-ink-200 bg-white p-3">
      {teacher.photoUrl
        ? <img src={teacher.photoUrl} alt="" width="48" height="48" decoding="async" className="h-12 w-12 shrink-0 rounded-xl bg-brand-50 object-cover object-top" />
        : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><GraduationCap size={22} aria-hidden="true" /></span>}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-ink-900">{course ? course.title : teacher.name}</p>
        <p className="mt-0.5 truncate text-xs text-ink-600">{course ? `${teacher.name} · ` : ''}{teacher.subject}</p>
        {grade && <p className="mt-0.5 text-xs font-semibold text-brand-700">{grade}</p>}
      </div>
      {course && (
        <Tag tone={paid ? 'brand' : 'success'} className="shrink-0 text-center">
          {plan ? <span>{fmtMoney(plan.finalPrice)}<span className="block text-[11px] font-medium">/ {monthsLabel(plan.months)}</span></span>
            : paid ? 'السعر عند المدرس' : 'مجاني'}
        </Tag>
      )}
    </div>
  )
}
