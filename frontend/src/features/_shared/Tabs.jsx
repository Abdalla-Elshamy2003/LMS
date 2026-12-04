import { useRef } from 'react'

/**
 * A row of tabs for switching sections of one screen. `tabs`: [{ key, label, icon? }].
 * Arrow keys move between tabs (Right goes to the previous one in RTL), Home/End jump to the ends.
 * Give the matching panel `role="tabpanel"`, `id={panelId(key)}` and `aria-labelledby={tabId(key)}`.
 */
export const tabId = (key) => `tab-${key}`
export const panelId = (key) => `panel-${key}`

export default function Tabs({ tabs, value, onChange, label }) {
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
      className="flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map(({ key, label: text, icon: Icon }) => {
        const on = key === value
        return (
          <button key={key} type="button" role="tab" id={tabId(key)} aria-selected={on} aria-controls={panelId(key)}
            tabIndex={on ? 0 : -1} onClick={() => onChange(key)}
            className={`-mb-px inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 text-sm font-semibold transition-colors focus-visible:outline-offset-[-3px] ${on ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-600 hover:border-ink-300 hover:text-ink-900'}`}>
            {Icon && <Icon size={16} aria-hidden="true" />}{text}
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
