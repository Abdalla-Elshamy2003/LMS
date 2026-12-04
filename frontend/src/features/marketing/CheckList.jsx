import { Check } from 'lucide-react'

const TONES = { mint: 'bg-mint-100 text-mint-800', brand: 'bg-brand-100 text-brand-800', grape: 'bg-grape-100 text-grape-800', sun: 'bg-sun-100 text-sun-800' }

/** A short list of facts, each ticked in one of the marker inks. */
export default function CheckList({ items, tone = 'mint', className = '' }) {
  return (
    <ul className={`space-y-2.5 ${className}`}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-700">
          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${TONES[tone] || TONES.mint}`}><Check size={13} strokeWidth={3} aria-hidden="true" /></span>
          {item}
        </li>
      ))}
    </ul>
  )
}
