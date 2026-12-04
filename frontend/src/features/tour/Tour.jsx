import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Compass, X } from 'lucide-react'
import { useDialog } from '../../hooks/useDialog'
import { Underlined } from '../../components/board/MarkerStroke'
import LeafMark from '../../components/brand/LeafMark'
import { EASE_OUT } from '../../components/ui'
import { palette } from '../../theme/tokens'
import { holeFor, isPhone, placeCard } from './tourGeometry'

const DIM = 'rgba(7, 20, 47, 0.66)'
const num = (n) => n.toLocaleString('ar-EG')

const findTarget = (name) => {
  if (!name) return null
  // The same entry exists in the desktop rail and the mobile drawer; take the one actually on screen.
  return Array.from(document.querySelectorAll(`[data-tour="${name}"]`)).find((el) => el.offsetParent !== null) || null
}

/** Tracks the on-screen box of the current step's target, following scroll and resize. */
function useTargetRect(step, ready) {
  const [rect, setRect] = useState(null)
  useLayoutEffect(() => {
    if (!step?.target || !ready) { setRect(null); return }
    const el = findTarget(step.target)
    if (!el) { setRect(null); return }
    el.scrollIntoView({ block: 'center', inline: 'nearest' })
    const measure = () => { const r = el.getBoundingClientRect(); setRect({ top: r.top, left: r.left, width: r.width, height: r.height }) }
    measure()
    const settle = setTimeout(measure, 320)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => { clearTimeout(settle); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [step, ready])
  return rect
}

/** Step dots: done, current and to come. */
function Progress({ index, total }) {
  return (
    <ol className="flex items-center gap-1.5" aria-label={`الخطوة ${num(index + 1)} من ${num(total)}`}>
      {Array.from({ length: total }, (_, i) => (
        <li key={i} aria-hidden="true"
          className={`h-2 rounded-full transition-all duration-300 ${i === index ? 'w-6 bg-brand-600' : i < index ? 'w-2 bg-mint-500' : 'w-2 bg-ink-200'}`} />
      ))}
    </ol>
  )
}

function CloseButton({ onClick, className = '' }) {
  return (
    <button type="button" onClick={onClick} aria-label="إنهاء الجولة"
      className={`grid h-11 w-11 place-items-center rounded-full text-ink-600 transition hover:bg-ink-100 hover:text-ink-900 ${className}`}>
      <X size={20} aria-hidden="true" />
    </button>
  )
}

/** The opening and closing card: large, split, with the role's picture and what the tour will cover. */
function IntroCard({ step, steps, index, total, art, onNext, onClose, titleId, bodyId }) {
  const done = step.kind === 'done'
  const stops = steps.filter((s) => !s.kind)
  return (
    <div className="grid overflow-hidden rounded-[2rem] bg-white sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
      <div className="ink-field relative min-h-[11rem] sm:min-h-[26rem]">
        {art && <img src={art} alt="" width="1200" height="670" decoding="async" className="absolute inset-0 h-full w-full object-cover object-left" />}
        <LeafMark ink="white" size={72} className="absolute bottom-5 start-5 opacity-80" />
      </div>
      <div className="relative flex flex-col p-6 sm:p-8">
        <CloseButton onClick={onClose} className="absolute end-3 top-3" />
        <p className="flex items-center gap-2 text-sm font-semibold text-brand-700">
          {done ? <Check size={16} aria-hidden="true" /> : <Compass size={16} aria-hidden="true" />}
          {done ? 'خلصت الجولة' : `جولة في ${num(stops.length)} خطوات`}
        </p>
        <h2 id={titleId} className="mt-3 pe-10 font-display text-[1.75rem] font-extrabold leading-tight text-ink-900 sm:text-[2rem]">
          <Underlined ink="sun" delay={250}>{step.title}</Underlined>
        </h2>
        <p id={bodyId} className="mt-4 text-base leading-relaxed text-ink-600">{step.body}</p>

        {!done && (
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {stops.map((s) => {
              const Icon = s.icon || Compass
              return (
                <li key={s.title} className="flex items-center gap-2.5 rounded-xl border border-ink-200 px-3 py-2 text-sm font-semibold text-ink-800">
                  <Icon size={16} aria-hidden="true" className="shrink-0 text-brand-600" />
                  <span className="truncate">{s.title}</span>
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-6">
          <Progress index={index} total={total} />
          <div className="flex items-center gap-2">
            {!done && <button type="button" onClick={onClose} className="btn-ghost">تخطّي</button>}
            <button type="button" onClick={onNext} className="btn-primary min-w-[8rem]">
              {done ? 'ابدأ' : 'يلا نبدأ'}{!done && <ArrowLeft size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {!done && <p className="mt-3 hidden text-xs text-ink-500 sm:block">الأسهم للتنقّل بين الخطوات، و Esc للخروج.</p>}
      </div>
    </div>
  )
}

/** One stop on the tour: the item's own icon, what it is, and the way forward. */
function StepCard({ step, index, total, onNext, onBack, onClose, titleId, bodyId }) {
  const Icon = step.icon || Compass
  const last = index === total - 1
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] bg-white p-5 sm:p-6">
      <LeafMark ink="brand" size={110} className="absolute -bottom-8 -end-6 opacity-[0.08]" />
      <div className="relative flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-600 text-white"><Icon size={22} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-ink-500">الخطوة {num(index)} من {num(total - 2)}</p>
          <h2 id={titleId} className="mt-1 font-display text-xl font-extrabold leading-snug text-ink-900 sm:text-[1.375rem]">
            <Underlined ink="sun" delay={180}>{step.title}</Underlined>
          </h2>
        </div>
        <CloseButton onClick={onClose} className="-me-2 -mt-2" />
      </div>
      <p id={bodyId} className="relative mt-4 text-base leading-relaxed text-ink-600">{step.body}</p>
      <div className="relative mt-5 flex items-center justify-between gap-3">
        <Progress index={index} total={total} />
        <div className="flex items-center gap-2">
          <button type="button" onClick={onBack} className="btn-ghost btn-sm min-w-[5.5rem]"><ArrowRight size={14} aria-hidden="true" />السابق</button>
          <button type="button" onClick={onNext} className="btn-primary btn-sm min-w-[5.5rem]">{last ? 'ابدأ' : 'التالي'}{!last && <ArrowLeft size={14} aria-hidden="true" />}</button>
        </div>
      </div>
    </div>
  )
}

/** The mint ring around the target, drawn on like a marker circle each time the target changes. */
function Ring({ hole, stepKey }) {
  const perimeter = Math.round(2 * (hole.width + hole.height))
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute overflow-visible transition-all duration-300 ease-out"
      style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height, boxShadow: `0 0 0 9999px ${DIM}`, borderRadius: 16 }}>
      <rect key={stepKey} x="1.5" y="1.5" width={hole.width - 3} height={hole.height - 3} rx="14"
        fill="none" stroke={palette.mint[400]} strokeWidth="3" className="marker-stroke is-drawn" style={{ '--len': perimeter, '--draw-ms': '650ms' }} />
    </svg>
  )
}

/** A short drawn arrow in the gap between the card and the ring, pointing at the target. */
function Pointer({ hole, box, side, stepKey }) {
  if (!side || side === 'top' || side === 'bottom') return null
  const y = Math.min(Math.max(hole.top + hole.height / 2, box.top + 28), box.top + 200)
  const fromRight = side === 'right' // card is left of the target, arrow runs rightwards
  const x1 = fromRight ? box.left + box.width + 8 : box.left - 8
  const x2 = fromRight ? hole.left - 6 : hole.left + hole.width + 6
  const dir = fromRight ? 1 : -1
  const d = `M${x1} ${y + 10}C${(x1 + x2) / 2} ${y + 14} ${(x1 + x2) / 2} ${y - 2} ${x2} ${y}M${x2} ${y}l${-9 * dir} -7M${x2} ${y}l${-10 * dir} 5`
  return (
    <svg aria-hidden="true" className="pointer-events-none fixed inset-0 h-full w-full overflow-visible">
      <path key={stepKey} d={d} fill="none" stroke={palette.sun[400]} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
        className="marker-stroke is-drawn" style={{ '--len': 260, '--draw-delay': '250ms', '--draw-ms': '500ms' }} />
    </svg>
  )
}

/**
 * The guided tour. Opens with a large card that says what it will cover, then spotlights one menu entry or
 * header control at a time with a card beside it (a sheet on phones, placed so it never covers the target),
 * and closes with a short "you're ready". Keyboard: arrows or Enter to move, Escape to leave.
 */
export default function Tour({ tour, art, onNeedSidebar }) {
  const { active, step, steps, index, total, next, back, close } = tour
  const titleId = useId(), bodyId = useId()
  const dialogRef = useDialog(active, close)
  const cardRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [cardHeight, setCardHeight] = useState(260)
  const intro = step?.kind === 'welcome' || step?.kind === 'done'

  // A step inside the sidebar needs the mobile drawer open first; wait for it to slide in before measuring.
  useEffect(() => {
    if (!active) return
    setReady(false)
    onNeedSidebar?.(Boolean(step?.inSidebar))
    const timer = setTimeout(() => setReady(true), step?.inSidebar && isPhone() ? 380 : 0)
    return () => clearTimeout(timer)
  }, [active, step, onNeedSidebar])

  useEffect(() => { if (!active) onNeedSidebar?.(false) }, [active, onNeedSidebar])

  useEffect(() => {
    if (!active) return
    const onKey = (e) => {
      if (e.target instanceof HTMLButtonElement && e.key === 'Enter') return
      if (e.key === 'ArrowLeft' || e.key === 'Enter') { e.preventDefault(); next() }
      if (e.key === 'ArrowRight') { e.preventDefault(); back() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, next, back])

  useLayoutEffect(() => {
    if (cardRef.current) setCardHeight(cardRef.current.offsetHeight)
  }, [step, ready])

  const rect = useTargetRect(intro ? null : step, ready)
  if (!active || !step) return null

  const hole = holeFor(rect)
  const { box, side } = placeCard(hole, cardHeight)
  const shared = { step, index, total, titleId, bodyId, onNext: next, onBack: back, onClose: close }

  return createPortal(
    <div className="fixed inset-0 z-[70]">
      {hole ? <Ring hole={hole} stepKey={index} /> : <div aria-hidden="true" className="absolute inset-0" style={{ background: DIM }} />}
      {hole && <Pointer hole={hole} box={box} side={side} stepKey={index} />}
      <div aria-hidden="true" className="absolute inset-0" onClick={close} />

      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId} tabIndex={-1}
        className={intro
          ? 'absolute inset-x-3 top-1/2 mx-auto max-h-[92dvh] max-w-3xl -translate-y-1/2 overflow-y-auto rounded-[2rem] shadow-float outline-none sm:inset-x-6'
          : 'absolute rounded-[1.75rem] shadow-float outline-none transition-[top,left] duration-300 ease-out'}
        style={intro ? undefined : box}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={index} ref={cardRef} aria-live="polite"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: EASE_OUT }}>
            {intro ? <IntroCard {...shared} steps={steps} art={art} /> : <StepCard {...shared} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>,
    document.body,
  )
}
