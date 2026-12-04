import { ShieldCheck } from 'lucide-react'
import { Tag } from '../../components/ui'
import { perMonths } from '../../lib/subscriptions'
import Money from './Money'

/**
 * A paid course is sold with its year: the year's price, or the teacher's word until one is set.
 * Older backends don't say; any course they return with a price is still sold by the year.
 */
export const isYearly = (course) =>
  !!course && (course.paid ?? Number(course.finalPrice ?? course.price) > 0) && !!(course.plan || course.grade)

function Price({ course, yearly }) {
  if (yearly) {
    if (course.plan?.finalPrice == null) return <span className="font-display text-xl font-extrabold text-ink-900">السعر عند المستر</span>
    return (
      <span className="text-end">
        <Money value={course.plan.finalPrice} className="font-display text-3xl font-extrabold text-ink-900" />
        <span className="block text-xs font-semibold text-ink-500">{perMonths(course.plan.months)}</span>
      </span>
    )
  }
  if (course.discountPercent > 0) {
    return (
      <span className="flex items-baseline gap-2">
        <del className="text-sm text-ink-500"><Money value={course.price} /></del>
        <Money value={course.finalPrice} className="font-display text-3xl font-extrabold text-ink-900" />
      </span>
    )
  }
  return <Money value={course.price} className="font-display text-3xl font-extrabold text-ink-900" />
}

/** What is being bought: the course, its teacher and the amount to transfer. */
export default function CourseSummary({ course }) {
  const yearly = isYearly(course)
  return (
    <section aria-label="ملخص الطلب" className="card overflow-hidden">
      {course.coverUrl && <img src={course.coverUrl} alt="" width="400" height="300" className="aspect-[4/3] w-full object-cover" />}
      <div className="p-5 sm:p-6">
        {course.subject && <p className="text-sm font-semibold text-brand-700">{course.subject}</p>}
        <h2 className="mt-1 text-xl font-bold leading-snug text-ink-900">{course.title}</h2>
        {course.teacher && <p className="mt-1 text-sm text-ink-600">مع {course.teacher.name}</p>}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink-200 pt-4">
          <span className="text-sm font-semibold text-ink-600">{yearly ? `اشتراك ${course.plan?.year || course.grade || 'السنة'}` : 'السعر'}</span>
          <Price course={course} yearly={yearly} />
        </div>
        {!yearly && course.discountPercent > 0 && <Tag tone="danger" className="mt-3">خصم {course.discountPercent}% لفترة محدودة</Tag>}
        <p className="mt-4 flex items-center gap-2 text-xs text-ink-600"><ShieldCheck size={15} className="shrink-0 text-emerald-600" aria-hidden="true" /> بياناتك محمية بالكامل</p>
      </div>
    </section>
  )
}
