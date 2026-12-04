import { Link } from 'react-router-dom'
import { BookOpen, EyeOff, Users2 } from 'lucide-react'
import ActionMenu from '../../../components/ActionMenu'
import { Card, Tag } from '../../../components/ui'
import { fmtMoney } from '../../../lib/format'

/** Flat ink covers for courses without a picture; the course's place in the list picks one. */
const COVER_INKS = ['bg-brand-800', 'bg-grape-700', 'bg-mint-700', 'bg-sun-700', 'bg-brand-950', 'bg-grape-900']
const CARD_INKS = ['brand', 'grape', 'mint', 'sun', 'brand', 'grape']

function Price({ course }) {
  const price = Number(course.finalPrice ?? course.price)
  // A paid course of a school year is sold with that year's subscription, priced in «خطط الاشتراك».
  if (course.grade && price > 0) return <Tag tone="brand">ضمن اشتراك السنة</Tag>
  if (price <= 0) return <span className="font-bold text-emerald-700">مجاني</span>
  if (course.discountPercent > 0) return (
    <span className="flex items-baseline gap-1.5">
      <s className="text-xs text-ink-500"><bdi>{fmtMoney(course.price)}</bdi></s>
      <bdi className="font-bold text-rose-700">{fmtMoney(course.finalPrice)}</bdi>
    </span>
  )
  return <bdi className="font-bold text-brand-700">{fmtMoney(course.price)}</bdi>
}

export default function CourseCard({ course: c, index, href, actions }) {
  return (
    <Card as="li" interactive mark ink={CARD_INKS[index % CARD_INKS.length]} padding="">
      {actions && (
        <div className="absolute end-3 top-3 z-10 flex items-center gap-1.5">
          {c.status === 'HIDDEN' && <span className="chip bg-white text-ink-700"><EyeOff size={13} aria-hidden="true" /> مخفي من الموقع</span>}
          <span className="rounded-full bg-white"><ActionMenu label={`خيارات ${c.title}`} items={actions} /></span>
        </div>
      )}
      <Link to={href} className="block h-full">
        <div className={`relative p-5 ${COVER_INKS[index % COVER_INKS.length]} ${c.coverUrl ? 'aspect-[4/3]' : 'h-28'}`}>
          {c.coverUrl
            ? <img src={c.coverUrl} alt="" loading="lazy" decoding="async" width="400" height="300" className="absolute inset-0 h-full w-full object-cover" />
            : (
              <>
                <div className="bg-grid absolute inset-0 opacity-40" aria-hidden="true" />
                <BookOpen className="relative text-white" size={26} aria-hidden="true" />
                {c.subject && <span className="chip absolute bottom-4 end-5 bg-white/20 text-white">{c.subject}</span>}
              </>
            )}
          {c.discountPercent > 0 && <span className="chip absolute bottom-4 start-5 bg-rose-600 text-white">خصم {c.discountPercent}%</span>}
        </div>
        <div className="p-5">
          <h3 className="font-display text-lg font-bold leading-snug text-ink-900">{c.title}</h3>
          <p className="mt-1 text-xs text-ink-500">{c.grade ? `${c.grade} · ` : ''}{c.teacherName || 'بدون مدرس'}{c.schedule ? ` · ${c.schedule}` : ''}</p>
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm text-ink-600"><Users2 size={15} aria-hidden="true" /> {c.studentCount} طالب</span>
            <Price course={c} />
          </div>
        </div>
      </Link>
    </Card>
  )
}
