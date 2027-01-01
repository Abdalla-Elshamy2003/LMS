import { Check, Compass, RotateCcw } from 'lucide-react'
import { palette } from '../../theme/tokens'

const num = (n) => n.toLocaleString('ar-EG')

function status({ started, done, completed }) {
  if (done) return { label: 'خلصت الجولة', action: 'أعد الجولة' }
  if (!started || completed === 0) return { label: 'لسه ما بدأتش', action: 'ابدأ الجولة' }
  return { label: 'وقفت في النص', action: 'كمّل الجولة' }
}

/** Ring that fills as steps are seen; used on its own when the rail is folded to icons. */
function Ring({ completed, stops, done, size = 40 }) {
  const r = (size - 6) / 2
  const length = 2 * Math.PI * r
  const share = stops ? completed / stops : 0
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="4" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={done ? palette.mint[400] : palette.sun[400]} strokeWidth="4"
          strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - share)} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-white">
        {done ? <Check size={16} aria-hidden="true" /> : <Compass size={16} aria-hidden="true" />}
      </span>
    </span>
  )
}

/**
 * The tour's place in the sidebar: how many steps have been seen out of the total, and one button that
 * starts, resumes or replays it. Folded rail: just the ring, as a button.
 */
export default function TourProgress({ tour, collapsed }) {
  const { completed, stops, done, started, start, restart } = tour
  const { label, action } = status(tour)
  const count = `${num(completed)} من ${num(stops)} خطوات`

  if (collapsed) {
    return (
      <button type="button" data-tour="tour-card" onClick={start} aria-label={`${action}، ${count}`} title={`${action} (${count})`}
        className="mx-auto grid min-h-[44px] w-full place-items-center rounded-xl py-1 outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">
        <Ring completed={completed} stops={stops} done={done} />
      </button>
    )
  }

  // Finished: one quiet line, so the menu gets the room back.
  if (done) {
    return (
      <button type="button" data-tour="tour-card" onClick={start}
        className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-sm font-semibold text-brand-100 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white">
        <RotateCcw size={16} aria-hidden="true" /> {action}
      </button>
    )
  }

  return (
    <div data-tour="tour-card" className="rounded-2xl bg-white/[0.06] p-3">
      <div className="flex items-center gap-3">
        <Ring completed={completed} stops={stops} done={done} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">الجولة التعريفية</p>
          <p className="mt-0.5 text-xs text-brand-200">{label}</p>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-brand-100">{count}</span>
        </div>
        <div role="progressbar" aria-label="تقدّم الجولة" aria-valuemin={0} aria-valuemax={stops} aria-valuenow={completed} aria-valuetext={count}
          className="mt-1.5 flex gap-1">
          {Array.from({ length: stops }, (_, i) => (
            <span key={i} aria-hidden="true" className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < completed ? 'bg-sun-400' : 'bg-white/15'}`} />
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button type="button" onClick={start}
          className="flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-mint-400 px-3 text-sm font-bold text-ink-950 outline-none transition hover:bg-mint-300 focus-visible:ring-2 focus-visible:ring-white">
          <Compass size={16} aria-hidden="true" />
          {action}
        </button>
        {started && completed > 0 && (
          <button type="button" onClick={restart} aria-label="ابدأ الجولة من الأول" title="من الأول"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-brand-100 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white">
            <RotateCcw size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
