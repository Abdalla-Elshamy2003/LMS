import { useEffect, useId, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, X } from 'lucide-react'
import { useDialog } from '../../hooks/useDialog'
import MarkerStroke from '../../components/board/MarkerStroke'
import { palette } from '../../theme/tokens'

const PAD = 8          // breathing room around the highlighted element
const GAP = 14         // distance between the highlight and the card
const CARD_WIDTH = 340
// A mint marker ring around the target, then the dim that covers everything else.
const SPOTLIGHT = `0 0 0 3px ${palette.mint[400]}, 0 0 0 9999px rgba(7, 20, 47, 0.62)`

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
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const measure = () => { const r = el.getBoundingClientRect(); setRect({ top: r.top, left: r.left, width: r.width, height: r.height }) }
    measure()
    const settle = setTimeout(measure, 320)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => { clearTimeout(settle); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [step, ready])
  return rect
}

/** Puts the card beside the highlight where there is room (the sidebar is on the right in RTL), else below or above. */
function cardPosition(rect) {
  const vw = window.innerWidth, vh = window.innerHeight
  const width = Math.min(CARD_WIDTH, vw - 24)
  if (!rect) return { width, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  const clampTop = (top) => Math.max(12, Math.min(top, vh - 260))
  const clampLeft = (left) => Math.max(12, Math.min(left, vw - width - 12))
  if (rect.left - GAP - width > 12) return { width, top: clampTop(rect.top - PAD), left: rect.left - GAP - PAD - width }
  if (rect.left + rect.width + GAP + width < vw - 12) return { width, top: clampTop(rect.top - PAD), left: rect.left + rect.width + GAP + PAD }
  const below = rect.top + rect.height + GAP + PAD
  return below + 240 < vh
    ? { width, top: below, left: clampLeft(rect.left + rect.width / 2 - width / 2) }
    : { width, bottom: Math.max(12, vh - rect.top + GAP + PAD), left: clampLeft(rect.left + rect.width / 2 - width / 2) }
}

/**
 * The guided tour: dims the page, cuts a window around one thing at a time, and explains it in a small card.
 * Keyboard: Enter or the arrow keys move between steps, Escape leaves. Screen readers get each step announced.
 */
export default function Tour({ tour, art, onNeedSidebar }) {
  const { active, step, index, total, next, back, close } = tour
  const titleId = useId(), bodyId = useId()
  const dialogRef = useDialog(active, close)
  const [ready, setReady] = useState(false)

  // A step inside the sidebar needs the mobile drawer open first; wait for it to slide in before measuring.
  useEffect(() => {
    if (!active) return
    setReady(false)
    onNeedSidebar?.(Boolean(step?.inSidebar))
    const timer = setTimeout(() => setReady(true), step?.inSidebar ? 380 : 0)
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

  const rect = useTargetRect(step, ready)
  if (!active || !step) return null

  const isLast = index === total - 1
  const standalone = step.kind === 'welcome' || step.kind === 'done' || !rect
  const hole = rect && { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }

  return createPortal(
    <div className="fixed inset-0 z-[70]">
      {/* The dim layer. With a target it is the huge shadow of the cut-out window; without one, a plain scrim. */}
      {hole
        ? <div aria-hidden="true" className="pointer-events-none absolute rounded-2xl transition-all duration-300 ease-out" style={{ ...hole, boxShadow: SPOTLIGHT }} />
        : <div aria-hidden="true" className="absolute inset-0 bg-ink-950/60" />}
      <div aria-hidden="true" className="absolute inset-0" onClick={close} />

      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={bodyId} tabIndex={-1}
        className="absolute rounded-3xl border border-ink-200 bg-white p-5 shadow-lift outline-none transition-[top,left] duration-300 ease-out"
        style={cardPosition(hole)}>
        <button type="button" onClick={close} aria-label="إنهاء الجولة"
          className="absolute end-3 top-3 grid h-9 w-9 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-ink-900">
          <X size={18} aria-hidden="true" />
        </button>

        {standalone && art && <img src={art} alt="" width="320" height="200" decoding="async" className="mb-4 h-36 w-full rounded-2xl object-cover" />}

        <div aria-live="polite">
          <h2 id={titleId} className="pe-8 font-display text-xl font-extrabold leading-snug text-ink-900">
            <span className="relative inline-block">
              {step.title}
              <MarkerStroke key={index} shape="underline" ink="sun" width={5} delay={150} className="absolute inset-x-0 -bottom-1 h-2 w-full" />
            </span>
          </h2>
          <p id={bodyId} className="mt-3 text-sm leading-relaxed text-ink-600">{step.body}</p>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-ink-500" aria-label={`الخطوة ${index + 1} من ${total}`}>
            <span className="tabular">{(index + 1).toLocaleString('ar-EG')}</span> من <span className="tabular">{total.toLocaleString('ar-EG')}</span>
          </p>
          <div className="flex items-center gap-2">
            {index > 0 && !isLast && (
              <button type="button" onClick={back} className="btn-ghost btn-sm"><ArrowRight size={14} aria-hidden="true" />السابق</button>
            )}
            {index === 0 && <button type="button" onClick={close} className="btn-ghost btn-sm">تخطّي</button>}
            <button type="button" onClick={next} className="btn-primary btn-sm">
              {isLast ? 'ابدأ' : index === 0 ? 'يلا نبدأ' : 'التالي'}{!isLast && <ArrowLeft size={14} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
