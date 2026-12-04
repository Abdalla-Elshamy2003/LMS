import { Link } from 'react-router-dom'
import { ArrowUpLeft, BookOpen, Play, PlayCircle } from 'lucide-react'
import { glyphFor } from '../../../components/bundles/bundleArt'
import Money from '../../checkout/Money'

/**
 * One lesson: cover, year, price and what it covers. The whole card opens the teacher's space; the play button over
 * the cover previews the video in place. Without a teacher space yet, the card itself plays the preview.
 */
export default function LessonCard({ item, subject, href, onPlay }) {
  const paid = Number(item.finalPrice ?? item.price) > 0
  const body = (
    <>
      <span className="bx-video-cover block">
        {item.cover ? <img src={item.cover} alt="" loading="lazy" decoding="async" /> : <span className="bx-video-glyph" dir="ltr" aria-hidden="true">{glyphFor(subject)}</span>}
        {item.year && <span className="absolute start-3 top-3 z-[1] rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-900 shadow-soft">{item.year}</span>}
        {item.price != null && (
          <span className="absolute bottom-3 end-3 z-[1] flex items-baseline gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-ink-900 shadow-soft">
            {paid ? <Money value={item.finalPrice ?? item.price} /> : 'مجاني'}
            {paid && Number(item.finalPrice) < Number(item.price) && <del className="text-xs font-medium text-ink-500"><Money value={item.price} /></del>}
          </span>
        )}
      </span>
      <span className="block p-5 text-start">
        <span className="line-clamp-1 block font-display text-lg font-bold text-ink-900">{item.title}</span>
        {item.description && <span className="mt-1 line-clamp-2 block min-h-[2.75rem] text-sm leading-relaxed text-ink-600">{item.description}</span>}
        <span className="mt-4 flex items-center justify-between gap-2 border-t border-ink-200 pt-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-ink-600">{item.preview ? <><PlayCircle size={14} aria-hidden="true" /> فيديو معاينة</> : <><BookOpen size={14} aria-hidden="true" /> كورس</>}</span>
          <span className="bx-accent-text inline-flex items-center gap-1">{href ? 'ادخل مساحة المدرس' : 'شاهد الفيديو'} <ArrowUpLeft size={14} aria-hidden="true" /></span>
        </span>
      </span>
    </>
  )
  return (
    <div className="relative">
      {href
        ? <Link to={href} className="bx-video h-full" aria-label={`${item.title} — ادخل مساحة المدرس`}>{body}</Link>
        : <button type="button" onClick={onPlay} className="bx-video w-full" aria-label={`شاهد ${item.title}`}>{body}</button>}
      {item.preview && (
        <span className="pointer-events-none absolute inset-x-0 top-0 z-[3] aspect-[16/10]">
          {href
            ? <button type="button" onClick={onPlay} className="bx-play pointer-events-auto" aria-label={`معاينة ${item.title}`}><Play size={20} fill="currentColor" aria-hidden="true" /></button>
            : <span className="bx-play" aria-hidden="true"><Play size={20} fill="currentColor" /></span>}
        </span>
      )}
    </div>
  )
}
