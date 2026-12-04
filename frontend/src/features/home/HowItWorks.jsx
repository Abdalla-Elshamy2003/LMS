import { useInViewOnce } from '../../hooks/useInViewOnce'
import SectionHead from './SectionHead'
import { PATHS, INK } from './content'

const LINES = {
  // Drawn close to their rendered size, so the stroke keeps its weight without the non-scaling flag.
  across: { viewBox: '0 0 1000 24', d: 'M6 14C120 4 210 20 330 11s230-9 350 3 200 6 314-5', className: 'inset-x-[3%] top-2.5 hidden h-6 w-[94%] lg:block' },
  down: { viewBox: '0 0 20 320', d: 'M10 4C4 64 16 116 10 170s-5 96 0 146', className: 'bottom-[4.5rem] start-3 top-6 h-auto w-5 lg:hidden' },
}

/** The marker line that joins a path's stops: across on wide screens, down the side when they stack. Draws once. */
function JoinLine({ direction, ink }) {
  const [ref, seen] = useInViewOnce()
  const { viewBox, d, className } = LINES[direction]
  return (
    <svg ref={ref} viewBox={viewBox} preserveAspectRatio="none" aria-hidden="true" focusable="false"
      className={`pointer-events-none absolute overflow-visible ${className} ${INK[ink].text}`}>
      <path d={d} pathLength="1" stroke="currentColor" strokeWidth="4" className={`marker-stroke ${seen ? 'is-drawn' : ''}`} style={{ '--draw-ms': '1100ms' }} />
    </svg>
  )
}

/** One path through the product: three numbered stops joined by a drawn line. */
function Path({ who, ink, steps }) {
  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[7rem_minmax(0,1fr)]">
      <h3 className={`marker-note w-fit -rotate-3 text-[1.75rem] leading-none lg:mt-1.5 ${INK[ink].label}`}>{who}</h3>
      <ol className="relative grid gap-x-10 gap-y-8 lg:grid-cols-3">
        <JoinLine direction="across" ink={ink} />
        <JoinLine direction="down" ink={ink} />
        {steps.map((step) => (
          <li key={step.n} className="relative flex gap-4 lg:block">
            <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border-[3px] bg-white font-display text-xl font-extrabold leading-none ${INK[ink].border} ${INK[ink].label}`}>{step.n}</span>
            <div className="lg:mt-4">
              <p className="font-display text-xl font-extrabold text-ink-900">{step.title}</p>
              <p className="mt-1.5 max-w-xs text-[0.9375rem] leading-7 text-ink-600">{step.desc}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

export default function HowItWorks() {
  return (
    <section className="mx-auto max-w-[82rem] px-5 pt-24 sm:px-8 sm:pt-32 xl:px-10">
      <SectionHead title="٣ خطوات.. وتبدأ" />
      <div className="mt-12 space-y-14 lg:space-y-16">
        {PATHS.map((path) => <Path key={path.who} {...path} />)}
      </div>
    </section>
  )
}
