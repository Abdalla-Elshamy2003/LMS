import { CreditCard } from 'lucide-react'
import { BACKEND_PENDING_NOTE, UNAVAILABLE, reviewStatus } from '../applications'

/** The chip colour language used across the dashboard (bg-X-50 text-X-700 border-X-200). */
const TONES = {
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  brand: 'bg-brand-50 text-brand-700 border-brand-200',
  ink: 'bg-ink-50 text-ink-600 border-ink-200',
}

export function StatusChip({ tone = 'ink', icon: Icon, children, className = '' }) {
  return (
    <span className={`chip inline-flex items-center gap-1 border ${TONES[tone] || TONES.ink} ${className}`}>
      {Icon && <Icon size={12} aria-hidden="true" />} {children}
    </span>
  )
}

/** The stored review status. The backend writes only NEW today; a missing value is said to be missing. */
export function ApplicationStatusBadge({ status }) {
  const s = reviewStatus(status)
  return s ? <StatusChip tone={s.tone}>{s.label}</StatusChip> : <StatusChip>الحالة {UNAVAILABLE}</StatusChip>
}

/** Payment evidence, shown apart from the review status so payment and approval are never conflated. */
export function PaymentEvidenceBadge({ state }) {
  return <StatusChip tone={state.tone} icon={CreditCard}>{state.label}</StatusChip>
}

/** A value the backend does not provide yet. Always this word, never a dash that could read as "none". */
export function Unavailable({ note }) {
  return <span className="font-semibold text-ink-400" title={note || UNAVAILABLE}>{UNAVAILABLE}</span>
}

/** A disabled input: nothing can be typed or submitted until the endpoint behind it exists. */
export function LockedInput({ id, label }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="input cursor-not-allowed bg-ink-50" dir="ltr" disabled placeholder={UNAVAILABLE} title={BACKEND_PENDING_NOTE} />
    </div>
  )
}

/**
 * A pill switch between the panels of one dialog (e.g. new teacher / existing teacher). `tabs`: { key, label, id,
 * panelId }. Arrow keys move between tabs and focus the new one, as a tablist should.
 */
export function SegmentedTabs({ tabs, value, onChange, label }) {
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const at = tabs.findIndex((t) => t.key === value)
    const next = (at + (e.key === 'ArrowLeft' ? 1 : -1) + tabs.length) % tabs.length
    onChange(tabs[next].key)
    e.currentTarget.parentElement?.children[next]?.focus()
  }
  return (
    <div role="tablist" aria-label={label} className="grid rounded-2xl bg-ink-100 p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
      {tabs.map((t) => {
        const active = t.key === value
        return (
          <button key={t.key} type="button" role="tab" id={t.id} aria-selected={active} aria-controls={t.panelId} tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.key)} onKeyDown={onKeyDown}
            className={`rounded-xl px-3 py-2 text-sm font-bold outline-none transition focus-visible:ring-2 focus-visible:ring-brand-300 ${active ? 'bg-white text-ink-800 shadow-sm' : 'text-ink-500 hover:text-ink-700'}`}>
            {t.label}
          </button>
        )
      })}
    </div>
  )
}

/** A labelled value in a details card; Latin/numeric values are isolated from the RTL flow with dir="ltr". */
export function Field({ label, value, ltr = false, note }) {
  const empty = value == null || value === ''
  return (
    <div>
      <p className="text-xs text-ink-400">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-ink-800" dir={!empty && ltr ? 'ltr' : undefined}>
        {empty ? <Unavailable note={note} /> : value}
      </p>
    </div>
  )
}

/** A details-page card with the design's numbered-step header. */
export function SectionCard({ step, icon: Icon, title, aside, children }) {
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-extrabold text-ink-800">
          {step != null && <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-600 text-xs font-black text-white">{step}</span>}
          {Icon && <Icon size={18} className="text-brand-600" aria-hidden="true" />}
          {title}
        </h3>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}
