import { useId } from 'react'
import { Search, X } from 'lucide-react'

/**
 * Search + filters + result count + clear, in one row above a list or table.
 * `search`: { value, onChange(text), label, placeholder }. Filters go in as children (selects, FilterChips, date inputs).
 * `count` is the ready-made result text ("١٢ فاتورة"); `onClear` shows only while `active` is true.
 */
export default function FilterBar({ search, children, count, active = false, onClear, actions, className = '' }) {
  const id = useId()
  return (
    <div role="search" className={`flex flex-wrap items-end gap-3 ${className}`}>
      {search && (
        <div className="min-w-[220px] flex-1 sm:max-w-sm">
          <label htmlFor={id} className="sr-only">{search.label || search.placeholder}</label>
          <div className="relative">
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input id={id} type="search" className="input ps-11" value={search.value} placeholder={search.placeholder}
              onChange={(e) => search.onChange(e.target.value)} />
          </div>
        </div>
      )}
      {children}
      <div className="ms-auto flex flex-wrap items-center gap-3">
        {active && onClear && (
          <button type="button" onClick={onClear} className="btn-ghost btn-sm"><X size={14} aria-hidden="true" />مسح الفلاتر</button>
        )}
        {count != null && <p className="tabular text-sm text-ink-600" role="status" aria-live="polite">{count}</p>}
        {actions}
      </div>
    </div>
  )
}

/** A labelled select for the filter row. `options`: [{ value, label }]. */
export function FilterSelect({ label, value, onChange, options, className = '' }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">{label}</label>
      <select id={id} className="input min-w-[160px]" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

/** One-of-many filter as pressed buttons. `options`: [{ value, label }]. */
export function FilterChips({ label, value, onChange, options }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value === o.value
        return (
          <button key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)}
            className={`inline-flex min-h-[36px] items-center rounded-full border px-3.5 text-xs font-semibold transition ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-ink-400 hover:bg-ink-50'}`}>
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
