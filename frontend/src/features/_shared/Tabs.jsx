import { useRef } from 'react'

/**
 * A row of tabs for switching sections of one screen. `tabs`: [{ key, label, icon? }].
 * Arrow keys move between tabs (Right goes to the previous one in RTL), Home/End jump to the ends.
 * `variant="tiles"`: every tab always in view (two by two on phones), each with its own `figure` and `note`, for a screen
 * whose sections must not be missed. Give the matching panel `role="tabpanel"`, `id={panelId(key)}` and `aria-labelledby={tabId(key)}`.
 */
export const tabId = (key) => `tab-${key}`
export const panelId = (key) => `panel-${key}`

const TILE = {
  on: 'border-brand-600 bg-brand-50 ring-1 ring-inset ring-brand-600',
  off: 'border-ink-200 bg-white hover:border-brand-300 hover:bg-brand-50/40',
}

function TileLabel({ tab: { label, icon: Icon, figure, note, alert }, on }) {
  return (
    <>
      <span className={`flex items-center gap-2 text-sm font-semibold ${on ? 'text-brand-800' : 'text-ink-700'}`}>{Icon && <Icon size={16} aria-hidden="true" />}{label}</span>
      <span className="mt-1.5 block font-display text-xl font-extrabold leading-tight text-ink-900 sm:text-2xl">{figure}</span>
      {note && <span className={`mt-0.5 block text-xs ${alert ? 'font-semibold text-amber-800' : 'text-ink-600'}`}>{note}</span>}
    </>
  )
}

const tileClass = (on) => `rounded-2xl border p-3.5 text-start transition-colors sm:p-4 ${on ? TILE.on : TILE.off}`

const LINE = 'inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap px-4 text-sm font-semibold transition-colors focus-visible:outline-offset-[-3px]'
const lineClass = (on) => `${LINE} -mb-px border-b-2 ${on ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-600 hover:border-ink-300 hover:text-ink-900'}`

export default function Tabs({ tabs, value, onChange, label, variant = 'line' }) {
  const tiles = variant === 'tiles'
  const list = useRef(null)
  const onKeyDown = (e) => {
    const at = tabs.findIndex((t) => t.key === value)
    const rtl = getComputedStyle(list.current).direction === 'rtl'
    const moves = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }
    let next = at
    if (e.key in moves) next = (at + moves[e.key] + tabs.length) % tabs.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = tabs.length - 1
    else return
    e.preventDefault()
    onChange(tabs[next].key)
    list.current.querySelector(`#${tabId(tabs[next].key)}`)?.focus()
  }
  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={onKeyDown}
      className={tiles ? 'grid grid-cols-2 gap-3 lg:grid-cols-4' : 'flex gap-1 overflow-x-auto border-b border-ink-200'}>
      {tabs.map((tab) => {
        const { key, label: text, icon: Icon } = tab
        const on = key === value
        return (
          <button key={key} type="button" role="tab" id={tabId(key)} aria-selected={on} aria-controls={panelId(key)}
            tabIndex={on ? 0 : -1} onClick={() => onChange(key)}
            className={tiles ? tileClass(on) : lineClass(on)}>
            {tiles ? <TileLabel tab={tab} on={on} /> : <>{Icon && <Icon size={16} aria-hidden="true" />}{text}</>}
          </button>
        )
      })}
    </div>
  )
}

/** The panel that belongs to a tab. */
export function TabPanel({ tab, children, className = '' }) {
  return <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)} tabIndex={-1} className={className}>{children}</div>
}
