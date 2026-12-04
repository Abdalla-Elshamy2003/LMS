import { useId } from 'react'
import { Link } from 'react-router-dom'
import { CountUp } from './Progress'

/** The top of every app screen: what this page is, one line of context, and its actions. */
export function PageHeader({ title, description, actions, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="page-title">{title}</h2>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-500">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** A titled block of content. Use instead of hand-rolled `card p-6` + heading; `as` sets the heading level. */
export function Section({ title, description, action, children, className = '', flush = false, as: Heading = 'h3' }) {
  return (
    <section className={`card ${flush ? '' : 'p-5 sm:p-6'} ${className}`}>
      {(title || action) && (
        <div className={`flex flex-wrap items-center justify-between gap-3 ${flush ? 'px-5 pt-5 sm:px-6' : ''} mb-4`}>
          <div className="min-w-0">
            {title && <Heading className="section-title">{title}</Heading>}
            {description && <p className="mt-0.5 text-sm text-ink-500">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

const TILE_TONES = {
  brand: 'bg-brand-50 text-brand-700', mint: 'bg-mint-50 text-mint-700', grape: 'bg-grape-50 text-grape-700',
  sun: 'bg-sun-50 text-sun-700', success: 'bg-emerald-50 text-emerald-700', danger: 'bg-rose-50 text-rose-700',
}

/** One figure with its label: a number counts up, any other value shows as given. `to` makes the tile a link to its source. */
export function StatTile({ label, value, suffix = '', decimals = 0, icon: Icon, tone = 'brand', hint, to, format }) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink-600">{label}</p>
        {Icon && <span className={`grid h-9 w-9 place-items-center rounded-xl ${TILE_TONES[tone] || TILE_TONES.brand}`}><Icon size={18} aria-hidden="true" /></span>}
      </div>
      <p className="mt-2 font-display text-3xl font-extrabold leading-none text-ink-900">
        {format ? format(value) : typeof value === 'number' ? <CountUp value={value} decimals={decimals} suffix={suffix} /> : value}
      </p>
      {hint && <p className="mt-2 text-xs text-ink-500">{hint}</p>}
    </>
  )
  return to
    ? <Link to={to} className="card-interactive block p-4 sm:p-5">{body}</Link>
    : <div className="card p-4 sm:p-5">{body}</div>
}

/** Label + control + hint/error, wired together for assistive tech. Pass the control as a render prop. */
export function Field({ label, hint, error, required, children, className = '' }) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}{required && <span className="text-rose-600" aria-hidden="true"> *</span>}</label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined, required })}
      {error ? <p id={`${id}-error`} className="field-error" role="alert">{error}</p> : hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
    </div>
  )
}

// Generated art sits on its own blue, a shade off the banner's ink field: fading both side edges leaves no seam in either direction.
const ART_FADE = 'linear-gradient(to right, transparent, black 34%, black 66%, transparent)'

/** A full-colour banner that opens a section of the app (learning space, schedule, support). */
export function InkBanner({ title, description, children, art, className = '' }) {
  return (
    <div className={`ink-field relative overflow-hidden rounded-3xl p-6 sm:p-8 ${className}`}>
      <div className="relative z-10 max-w-2xl">
        <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{title}</h2>
        {description && <p className="mt-2 text-sm leading-relaxed text-brand-100 sm:text-base">{description}</p>}
        {children && <div className="mt-5 flex flex-wrap gap-3">{children}</div>}
      </div>
      {art && (
        <img src={art} alt="" width="320" height="320" decoding="async"
          className="pointer-events-none absolute inset-y-0 end-0 h-full w-24 object-cover object-[60%_30%] sm:w-[36%] sm:object-[50%_30%]"
          style={{ maskImage: ART_FADE, WebkitMaskImage: ART_FADE }} />
      )}
    </div>
  )
}
