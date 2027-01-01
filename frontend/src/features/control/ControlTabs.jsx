import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'

const BASE = 'inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-sm font-semibold transition-colors'
const STATE = {
  on: 'border-brand-600 text-brand-700',
  off: 'border-transparent text-ink-600 hover:border-ink-300 hover:text-ink-900',
}

/** The control center's section bar. Each section is a link (`?tab=…`), so it can be bookmarked and shared. */
export default function ControlTabs({ tabs, current, onPick }) {
  const active = useRef(null)
  // The bar scrolls sideways: bring the open section into view, without moving the page itself.
  useEffect(() => { active.current?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [current])
  return (
    <nav aria-label="أقسام لوحة التحكم" className="flex gap-1 overflow-x-auto border-b border-ink-200">
      {tabs.map(({ key, label, icon: Icon }) => (
        <Link key={key} ref={current === key ? active : undefined} to={`?tab=${key}`} replace onClick={onPick} aria-current={current === key ? 'page' : undefined}
          className={`${BASE} ${current === key ? STATE.on : STATE.off}`}>
          <Icon size={16} aria-hidden="true" />{label}
        </Link>
      ))}
    </nav>
  )
}
