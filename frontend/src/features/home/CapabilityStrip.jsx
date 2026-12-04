import { PILLS, INK, INK_ORDER } from './content'

/** Everything the platform covers, written out once along the bottom of the board. */
export default function CapabilityStrip() {
  return (
    <section aria-label="ما تغطيه المنصة" className="border-y border-ink-200 bg-ink-50">
      <ul className="mx-auto flex max-w-[82rem] flex-wrap justify-center gap-x-7 gap-y-2.5 px-5 py-5 sm:px-8 xl:px-10">
        {PILLS.map((pill, i) => (
          <li key={pill} className="flex items-center gap-2.5 text-sm font-semibold text-ink-700 sm:text-[0.9375rem]">
            <span className={`h-2 w-2 shrink-0 rounded-full ${INK[INK_ORDER[i % INK_ORDER.length]].bg}`} aria-hidden="true" />
            {pill}
          </li>
        ))}
      </ul>
    </section>
  )
}
