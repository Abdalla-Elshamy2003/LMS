import { Check } from 'lucide-react'

/** One numbered step of the payment form; the number is the order the choices are made in. */
export function Step({ n, title, children }) {
  return (
    <fieldset>
      <legend className="mb-3 flex items-center gap-2 text-sm font-bold text-ink-800">
        <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{n}</span>{title}
      </legend>
      {children}
    </fieldset>
  )
}

/** A selectable option card: pressed when it is the current choice. */
export function Choice({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`relative min-h-[44px] rounded-2xl border-2 p-4 text-start transition duration-200 ${active ? 'border-brand-600 bg-brand-50' : 'border-ink-200 bg-white hover:border-brand-300'}`}>
      {active && (
        <span aria-hidden="true" className="absolute end-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-brand-600 text-white">
          <Check size={12} strokeWidth={3} />
        </span>
      )}
      {children}
    </button>
  )
}

/** A label and its amount on one line of the invoice summary. */
export function SummaryRow({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-600">{label}</dt>
      <dd className="shrink-0 font-semibold text-ink-900">{value}</dd>
    </div>
  )
}
