import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import CourseSlide from './CourseSlide'

const GAP = 20
const navClass = 'grid h-11 w-11 place-items-center rounded-full border border-ink-300 bg-white text-ink-900 transition hover:bg-ink-900 hover:text-white disabled:pointer-events-none disabled:opacity-40'

/**
 * Horizontal snap-slider for courses and lesson videos, so the section never grows taller however many the teacher
 * publishes. Arrows page by one card width and disable at each end; the track stays plain overflow-scroll underneath,
 * so touch swipe and keyboard scrolling keep working where the arrows are hidden.
 */
export default function CourseSlider({ items, ...slideProps }) {
  const track = useRef(null)
  const [edge, setEdge] = useState({ start: true, end: false })

  useEffect(() => {
    const el = track.current
    if (!el) return
    // RTL reports scrollLeft as 0 at the start and negative as you page forward, so compare on
    // absolute distance rather than raw sign — that way this works in both directions.
    const sync = () => {
      const pos = Math.abs(el.scrollLeft)
      setEdge({ start: pos < 8, end: pos >= el.scrollWidth - el.clientWidth - 8 })
    }
    sync()
    el.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    return () => { el.removeEventListener('scroll', sync); window.removeEventListener('resize', sync) }
  }, [items.length])

  const page = (dir) => {
    const el = track.current
    if (!el) return
    const step = el.querySelector('[data-slide]')?.offsetWidth || 300
    const direction = getComputedStyle(el).direction === 'rtl' ? 1 : -1
    el.scrollBy({ left: direction * dir * (step + GAP), behavior: 'smooth' })
  }

  return (
    <div>
      <div className="mb-4 hidden justify-end gap-2 sm:flex">
        <button type="button" onClick={() => page(1)} disabled={edge.start} aria-label="السابق" className={navClass}><ArrowRight size={18} aria-hidden="true" /></button>
        <button type="button" onClick={() => page(-1)} disabled={edge.end} aria-label="التالي" className={navClass}><ArrowLeft size={18} aria-hidden="true" /></button>
      </div>
      <div ref={track} tabIndex={0} role="group" aria-label="الكورسات والدروس"
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-1 pb-6 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((course, i) => <CourseSlide key={course.id} course={course} index={i} {...slideProps} />)}
      </div>
      {items.length > 1 && <p className="text-sm text-ink-600 sm:hidden">اسحب جانبياً لتصفّح باقي الكورسات والدروس</p>}
    </div>
  )
}
