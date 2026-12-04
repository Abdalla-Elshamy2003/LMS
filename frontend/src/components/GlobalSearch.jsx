import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Users, BookOpen, GraduationCap, FileQuestion, CornerDownLeft } from 'lucide-react'
import { useResource } from '../hooks/useResource'
import { useDialog } from '../hooks/useDialog'
import { useDebounced } from '../hooks/useDebounced'
import { Spinner, Tag, EASE_OUT } from './ui'

const TYPES = {
  student: { icon: Users, label: 'طالب' },
  course: { icon: BookOpen, label: 'كورس' },
  teacher: { icon: GraduationCap, label: 'مدرس' },
  exam: { icon: FileQuestion, label: 'امتحان' },
}
const DEBOUNCE_MS = 250
const selectResults = (data) => data.results || []
const optionKey = (r) => `${r.type}-${r.id}`

/** Quick search across students, courses, teachers and exams. Opens with the header button or Ctrl/Cmd+K. */
export default function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const nav = useNavigate()
  const uid = useId()
  const listId = `${uid}-list`
  const listRef = useRef(null)
  const close = () => setOpen(false)
  const dialogRef = useDialog(open, close)

  // useResource drops any response that is not for the latest term, so a slow early request never overwrites a later one.
  const term = useDebounced(q.trim(), DEBOUNCE_MS)
  const search = useResource(open && term ? '/search' : null, { params: { q: term }, select: selectResults })
  const results = term ? search.data || [] : []
  const waiting = Boolean(q.trim()) && (q.trim() !== term || search.loading)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(true) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => { setActive(0) }, [search.data])
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const go = (r) => { setOpen(false); setQ(''); nav(r.href) }

  const onInputKey = (e) => {
    const last = results.length - 1
    const moves = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last }
    if (e.key in moves && results.length) { e.preventDefault(); setActive(moves[e.key]) }
    else if (e.key === 'Enter' && results[active]) { e.preventDefault(); go(results[active]) }
  }

  const status = !q.trim() ? 'ابدأ الكتابة للبحث'
    : waiting ? 'جارٍ البحث'
      : search.error ? 'تعذّر البحث. حاول مرة أخرى.'
        : results.length ? `${results.length} نتيجة` : 'لا توجد نتائج'

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="بحث سريع" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"
        className="flex min-h-[44px] items-center gap-2 rounded-full border border-ink-300 bg-white px-3.5 text-sm text-ink-500 transition hover:border-ink-400 hover:bg-ink-50 md:min-w-[220px]">
        <Search size={18} aria-hidden="true" />
        <span className="hidden md:inline">بحث سريع</span>
        <kbd dir="ltr" className="ms-auto hidden rounded-md bg-ink-100 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-ink-600 md:inline">Ctrl K</kbd>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            <div className="absolute inset-0 bg-ink-950/50" onClick={close} aria-hidden="true" />
            <motion.div ref={dialogRef} role="dialog" aria-modal="true" aria-label="بحث سريع" tabIndex={-1}
              className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-float outline-none"
              initial={{ y: -10 }} animate={{ y: 0 }} exit={{ y: -10 }} transition={{ duration: 0.18, ease: EASE_OUT }}>
              <div className="flex items-center gap-3 border-b border-ink-200 px-5">
                <Search size={20} aria-hidden="true" className="shrink-0 text-ink-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onInputKey}
                  role="combobox" aria-label="ابحث عن طالب أو كورس أو مدرس أو امتحان" aria-autocomplete="list"
                  aria-expanded={results.length > 0} aria-controls={listId}
                  aria-activedescendant={results[active] ? `${uid}-${optionKey(results[active])}` : undefined}
                  autoComplete="off" spellCheck={false}
                  placeholder="ابحث عن طالب أو كورس أو مدرس أو امتحان"
                  className="min-h-[56px] min-w-0 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400" />
                {waiting && <Spinner className="h-4 w-4 shrink-0" />}
              </div>
              <div className="max-h-[50vh] overflow-y-auto p-2">
                <ul id={listId} ref={listRef} role="listbox" aria-label="نتائج البحث">
                  {results.map((r, i) => {
                    const type = TYPES[r.type] || { icon: Search, label: r.type }
                    const on = i === active
                    return (
                      // The input keeps focus; mousedown is cancelled so a click never blurs it before the navigation.
                      <li key={optionKey(r)} id={`${uid}-${optionKey(r)}`} role="option" aria-selected={on}
                        onMouseDown={(e) => e.preventDefault()} onClick={() => go(r)} onMouseMove={() => setActive(i)}
                        className={`flex min-h-[52px] cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 ${on ? 'bg-brand-50' : ''}`}>
                        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700"><type.icon size={17} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink-900">{r.title}</span>
                          {r.subtitle && <span className="block truncate text-xs text-ink-500">{r.subtitle}</span>}
                        </span>
                        <Tag>{type.label}</Tag>
                        <CornerDownLeft size={15} aria-hidden="true" className={on ? 'text-ink-500' : 'invisible'} />
                      </li>
                    )
                  })}
                </ul>
                <p role="status" aria-live="polite" className={results.length ? 'sr-only' : 'py-10 text-center text-sm text-ink-500'}>{status}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
