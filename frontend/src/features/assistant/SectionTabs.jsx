import { fmtNum } from '../../lib/format'

/**
 * Tabs that switch the section of a staff page. `tabs`: [{ key, label, icon?, count? }].
 * Arrow keys move between tabs (the app is right-to-left, so the left arrow goes to the next one).
 * Give the panel `role="tabpanel"` and `aria-labelledby={tabId(idBase, key)}`.
 */
export const tabId = (idBase, key) => `${idBase}-tab-${key}`

export default function SectionTabs({ idBase, label, tabs, value, onChange }) {
  const onKeyDown = (e) => {
    const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = tabs[(tabs.findIndex((t) => t.key === value) + step + tabs.length) % tabs.length]
    onChange(next.key)
    document.getElementById(tabId(idBase, next.key))?.focus()
  }
  return (
    <div role="tablist" aria-label={label} onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map(({ key, label: text, icon: Icon, count }) => {
        const on = key === value
        return (
          <button key={key} id={tabId(idBase, key)} type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => onChange(key)}
            className={`-mb-px inline-flex min-h-[44px] shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors focus-visible:outline-offset-[-3px] ${on ? 'border-brand-600 text-brand-800' : 'border-transparent text-ink-600 hover:border-ink-300 hover:text-ink-900'}`}>
            {Icon && <Icon size={16} aria-hidden="true" />}{text}
            {count > 0 && <span className="tabular rounded-full bg-rose-50 px-2 py-0.5 text-xs text-rose-800">{fmtNum(count)}</span>}
          </button>
        )
      })}
    </div>
  )
}
