import { Link } from 'react-router-dom'
import { ArrowUpLeft, Play } from 'lucide-react'
import { Tag } from '../../../components/ui'
import { sameYear } from '../../../lib/schoolYears'
import { monthsLabel } from '../../../lib/subscriptions'
import Money from '../../checkout/Money'
import { DEFAULT_COVERS } from './teacherLanding.data'

const actionClass = 'inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline'

function Price({ course, plan, real, paid }) {
  if (course.isVideo) return <span className="font-display text-lg font-bold text-ink-900">مشاهدة</span>
  // A paid course comes with its year's subscription: show what the year costs, and for how long.
  if (plan) return <span><Money value={plan.finalPrice} className="font-display text-xl font-extrabold text-ink-900" /><span className="block text-xs text-ink-600">/ {monthsLabel(plan.months)} للسنة كلها</span></span>
  if (real && paid) return <span className="font-display text-lg font-bold text-ink-900">السعر عند المستر</span>
  return (
    <span className="flex flex-wrap items-baseline gap-x-2">
      <Money value={course.finalPrice} className="font-display text-xl font-extrabold text-ink-900" />
      {course.discountPercent > 0 && <del className="text-xs text-ink-500"><Money value={course.price} /></del>}
    </span>
  )
}

/** One card in the teacher's slider: a real course, a published video, or a marked sample. */
export default function CourseSlide({ course: c, index, plans, subject, login, enroll, onPreview, onPick }) {
  const sample = String(c.id).startsWith('demo')
  const cover = c.coverUrl || DEFAULT_COVERS[index % DEFAULT_COVERS.length]
  // A course's own cover is the teacher's designed artwork (it already names the year): show it whole.
  const art = !!c.coverUrl && !c.isVideo
  const paid = Number(c.finalPrice ?? c.price) > 0
  const real = !sample && !c.isVideo
  const plan = real && paid ? plans.find((pl) => sameYear(pl.year, c.year)) : null
  // Tapping the artwork does what the card's button does: preview a video, or take the course.
  const coverClick = c.isVideo || sample ? (e) => { e.preventDefault(); onPreview(c, index) }
    : real && onPick ? (e) => { e.preventDefault(); onPick(c) } : undefined
  const year = c.year || c.grade

  return (
    <article data-slide className="card flex shrink-0 basis-[82%] snap-start flex-col overflow-hidden sm:basis-[19.5rem]">
      <Link to={real ? enroll(c) : login} onClick={coverClick} aria-label={c.isVideo || sample ? `معاينة ${c.title}` : `اشترك في ${c.title}`}
        className={`group relative block overflow-hidden bg-ink-900 ${art ? 'aspect-[1122/1402]' : 'aspect-[4/3]'}`}>
        <img src={cover} alt="" loading="lazy" decoding="async" className={`h-full w-full transition duration-500 ease-out group-hover:scale-[1.03] ${art ? 'object-contain' : 'object-cover'}`} />
        <span className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {!art && year ? <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-900 ">{year}</span> : <span />}
          {c.discountPercent > 0 && <span className="rounded-full bg-rose-600 px-3 py-1 text-xs font-bold text-white">خصم {c.discountPercent}%</span>}
        </span>
        {!art && <span className="absolute inset-0 m-auto grid h-14 w-14 place-items-center rounded-full bg-white text-brand-700 " aria-hidden="true"><Play size={20} fill="currentColor" /></span>}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink-600">
          <span>{c.isVideo ? 'درس بالفيديو' : art && c.year ? `${c.subject || subject} · ${c.year}` : (c.subject || subject)}</span>
          {sample && <Tag tone="warning">نموذج تجريبي</Tag>}
        </p>
        <h3 className="mt-2 text-xl font-bold leading-snug text-ink-900">{c.title}</h3>
        {c.description && <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-ink-600">{c.description}</p>}
        <div className="mt-auto pt-5"><div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-200 pt-4">
          <Price course={c} plan={plan} real={real} paid={paid} />
          {(sample || c.isVideo)
            ? <button type="button" aria-label={`معاينة ${c.title}`} onClick={() => onPreview(c, index)} className={actionClass}>معاينة <ArrowUpLeft size={17} aria-hidden="true" /></button>
            : onPick
              ? <button type="button" onClick={() => onPick(c)} className={actionClass}>{paid ? 'اشترك الآن' : 'ابدأ مجاناً'} <ArrowUpLeft size={17} aria-hidden="true" /></button>
              : <Link to={enroll(c)} className={actionClass}>{paid ? 'اشترك الآن' : 'اشترك مجاناً'} <ArrowUpLeft size={17} aria-hidden="true" /></Link>}
        </div></div>
        {/* The quiet way in for a student who already paid and holds the teacher's code. */}
        {real && paid && <Link to={`/checkout/${c.id}`} className="mt-1 inline-flex min-h-[44px] items-center text-xs font-semibold text-ink-600 underline hover:text-brand-700">معاك كود اشتراك من المستر؟</Link>}
      </div>
    </article>
  )
}
