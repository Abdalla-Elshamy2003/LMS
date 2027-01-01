import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, Clock, Users2 } from 'lucide-react'
import Pinned from '../../components/board/Pinned'
import { Tag } from '../../components/ui'
import Money from '../checkout/Money'
import { INK_ORDER, INK_TILE } from './inks'

/** One of a teacher's courses on their public profile: what it is, who it is for, the price and the way in. */
export default function CourseSheet({ course, index }) {
  const ink = INK_ORDER[index % INK_ORDER.length]
  const discounted = course.discountPercent > 0
  const free = Number(course.finalPrice ?? course.price) === 0
  return (
    <Pinned as="article" magnet={ink} tilt={index % 2 ? 0.7 : -0.7} className="pinned-lift flex h-full flex-col p-6">
      <div className="flex items-start gap-3">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${INK_TILE[ink]}`}><BookOpen size={20} aria-hidden="true" /></span>
        <div className="min-w-0">
          <h3 className="text-xl font-bold leading-snug text-ink-900">{course.title}</h3>
          <p className="mt-0.5 text-sm text-ink-500">{[course.subject, course.grade || course.gradeLevel].filter(Boolean).join(' · ') || '—'}</p>
        </div>
      </div>
      {course.description && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-600">{course.description}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Tag icon={Users2}>{Number(course.students ?? 0).toLocaleString('ar-EG')} طالب</Tag>
        {course.schedule && <Tag tone="mint" icon={Clock}>{course.schedule}</Tag>}
        {discounted && <Tag tone="danger">خصم {course.discountPercent}%</Tag>}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-ink-200 pt-4">
        <p className="flex items-baseline gap-2">
          {discounted && <del className="text-sm text-ink-500"><Money value={course.price} /></del>}
          <Money value={discounted ? course.finalPrice : course.price} className="font-display text-2xl font-extrabold text-ink-900" />
        </p>
        {/* The checkout asks for a paid code, which a free course never has: an account is all it needs. */}
        {free
          ? <Link to="/register" className="btn-primary" aria-label={`سجّل وابدأ ${course.title} مجاناً`}>سجّل وابدأ مجاناً <ArrowLeft size={16} aria-hidden="true" /></Link>
          : <Link to={`/checkout/${course.id}`} className="btn-primary" aria-label={`اشترك في ${course.title}`}>اشترك الآن <ArrowLeft size={16} aria-hidden="true" /></Link>}
      </div>
    </Pinned>
  )
}
