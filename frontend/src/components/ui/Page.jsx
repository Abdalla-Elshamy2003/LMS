import { useId } from 'react'
import { Link } from 'react-router-dom'
import { CountUp } from './Progress'
import { Card } from './Card'

/** A titled block of content. Use instead of hand-rolled `card p-6` + heading; `as` sets the heading level. */
export function Section({ title, description, action, children, className = '', flush = false, as: Heading = 'h2', mark = false, ink = 'brand' }) {
  return (
    <Card as="section" mark={mark} ink={ink} padding={flush ? '' : 'p-5 sm:p-6'} className={className}>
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
    </Card>
  )
}

const TILE_TONES = {
  brand: 'bg-brand-50 text-brand-700', mint: 'bg-mint-50 text-mint-700', grape: 'bg-grape-50 text-grape-700',
  sun: 'bg-sun-50 text-sun-700', success: 'bg-emerald-50 text-emerald-700', danger: 'bg-rose-50 text-rose-700',
}

/**
 * One figure with its label, on a card that carries the droos mark in the tile's ink.
 * A number counts up; any other value shows as given. `to` makes the tile a link to where the figure comes from.
 */
export function StatTile({ label, value, suffix = '', decimals = 0, icon: Icon, tone = 'brand', hint, to, format }) {
  const figure = format ? format(value) : typeof value === 'number' ? <CountUp value={value} decimals={decimals} suffix={suffix} /> : value
  return (
    <Card as={to ? Link : 'div'} to={to} interactive={Boolean(to)} mark ink={tone} padding="p-4 sm:p-5" className="stat-tile block sm:min-h-[8.5rem]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold text-ink-600">{label}</p>
        {Icon && <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl sm:h-10 sm:w-10 sm:rounded-2xl ${TILE_TONES[tone] || TILE_TONES.brand}`}><Icon size={19} aria-hidden="true" /></span>}
      </div>
      <p className="mt-2 break-words font-display text-xl font-extrabold leading-tight text-ink-900 sm:mt-3 sm:text-[2rem] sm:leading-none">{figure}</p>
      {hint && <p className="mt-2 text-xs text-ink-500">{hint}</p>}
    </Card>
  )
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
