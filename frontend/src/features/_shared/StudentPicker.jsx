import { useId, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { useDebounced } from '../../hooks/useDebounced'
import { Avatar, EmptyState, ErrorState, SkeletonList } from '../../components/ui'
import { fmtNum } from '../../lib/format'

const SIZE = 8

/**
 * The one way to pick a student: searches on the server and shows a handful of matches, so it works the same for ten
 * students and for two thousand. `value` is the picked student ({ id, fullName, code }) or null.
 * `persistent` keeps the list open beside the choice (master–detail pages); otherwise a pick collapses to one line.
 */
export default function StudentPicker({ value, onChange, label = 'الطالب', hideLabel = false, error, persistent = false, className = '' }) {
  const id = useId()
  const [q, setQ] = useState('')
  const term = useDebounced(q, 300)
  const open = persistent || !value
  const found = useResource(open ? '/students' : null, { params: { q: term, page: 0, size: SIZE } })
  const rows = found.data?.content
  const more = (found.data?.totalElements || 0) - (rows?.length || 0)

  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'label'}>{label}</label>
      {!open && (
        <div className="flex min-h-[48px] items-center gap-2.5 rounded-xl border border-ink-300 bg-white px-3 py-1.5">
          <Avatar name={value.fullName} size={30} />
          <span id={id} className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-900">{value.fullName}</span>
          <button type="button" onClick={() => onChange(null)} aria-label={`غيّر الطالب ${value.fullName}`}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-600 hover:bg-ink-100"><X size={17} aria-hidden="true" /></button>
        </div>
      )}
      {open && (
        <>
          <div className="relative">
            <Search size={17} aria-hidden="true" className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input id={id} type="search" className="input ps-11" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off"
              placeholder="ابحث بالاسم أو الكود أو التليفون" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
              onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} />
          </div>
          <div className="mt-2" aria-busy={found.loading || undefined}>
            {found.error && <ErrorState message={found.error} onRetry={found.reload} />}
            {!rows && !found.error && <SkeletonList rows={4} className="h-12" />}
            {rows?.length === 0 && <EmptyState compact topic="search" title={term ? 'مفيش طالب بالبيانات دي' : 'لسه مفيش طلاب'} />}
            {rows?.length > 0 && (
              <ul className={`space-y-1 overflow-y-auto ${persistent ? '' : 'max-h-64'}`}>
                {rows.map((s) => (
                  <li key={s.id}>
                    <button type="button" onClick={() => onChange(s)} aria-pressed={value?.id === s.id}
                      className={`flex min-h-[48px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start transition ${value?.id === s.id ? 'bg-brand-50 ring-1 ring-inset ring-brand-300' : 'hover:bg-ink-50'}`}>
                      <Avatar name={s.fullName} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink-900">{s.fullName}</span>
                        <span className="block truncate text-xs text-ink-500"><bdi dir="ltr">{s.code}</bdi>{s.grade && ` · ${s.grade}`}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {more > 0 && <p className="px-3 pt-2 text-xs text-ink-500">و{fmtNum(more)} غيرهم. اكتب جزء من الاسم عشان توصل أسرع.</p>}
          </div>
        </>
      )}
      {error && <p id={`${id}-error`} className="field-error" role="alert">{error}</p>}
    </div>
  )
}
