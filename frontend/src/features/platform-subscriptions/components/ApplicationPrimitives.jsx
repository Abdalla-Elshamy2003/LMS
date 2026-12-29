import { CreditCard } from 'lucide-react'
import { Tag } from '../../../components/ui'
import { BACKEND_PENDING_NOTE, UNAVAILABLE, reviewStatus } from '../applications'

/**
 * The feature's status tones, drawn as the theme's Tag so every chip on the dashboard speaks one colour language.
 * The tone names stay as the status maps use them; `sky` was already the brand ink (tokens alias it).
 */
const TAG_TONE = { sky: 'brand', brand: 'brand', amber: 'warning', emerald: 'success', rose: 'danger', ink: 'neutral' }

export function StatusChip({ tone = 'ink', icon, children, className = '' }) {
  return <Tag tone={TAG_TONE[tone] || 'neutral'} icon={icon} className={className}>{children}</Tag>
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
  return <span className="font-semibold text-ink-500" title={note || UNAVAILABLE}>{UNAVAILABLE}</span>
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
            className={`min-h-[44px] rounded-xl px-3 py-2 text-sm font-semibold outline-none transition focus-visible:ring-2 focus-visible:ring-brand-300 ${active ? 'bg-white text-brand-700 ring-1 ring-ink-200' : 'text-ink-600 hover:text-ink-900'}`}>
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
      <p className="text-xs text-ink-500">{label}</p>
      <p className="mt-0.5 text-sm font-bold text-ink-900" dir={!empty && ltr ? 'ltr' : undefined}>
        {empty ? <Unavailable note={note} /> : value}
      </p>
    </div>
  )
}

/** A details-page card with the design's numbered-step header, on the theme's flat card and section-title type. */
export function SectionCard({ id, step, icon: Icon, title, aside, children }) {
  return (
    <section id={id} className="card min-w-0 scroll-mt-24 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="section-title flex items-center gap-2">
          {step != null && <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-600 font-display text-sm font-bold text-white">{step}</span>}
          {Icon && <Icon size={18} className="text-brand-700" aria-hidden="true" />}
          {title}
        </h3>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}
