import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import ActionMenu from '../../components/ActionMenu'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui'

const ALIGN = { start: 'text-start', center: 'text-center', end: 'text-end' }
const SORT_ICON = { ascending: ArrowUp, descending: ArrowDown, none: ChevronsUpDown }
const SKELETON_WIDTHS = ['w-32', 'w-20', 'w-24', 'w-16', 'w-28']

function sortRows(rows, column, direction) {
  if (!column) return rows
  const value = column.sortValue || ((row) => row[column.key])
  const sign = direction === 'descending' ? -1 : 1
  return [...rows].sort((a, b) => {
    const x = value(a), y = value(b)
    if (x == null) return 1
    if (y == null) return -1
    return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ar')) * sign
  })
}

/**
 * The one table for staff screens.
 *
 * columns: [{ key, header, cell?(row), align?: 'start'|'center'|'end', sortable?, sortValue?(row), className?, headerClassName? }]
 * rowActions(row) returns ActionMenu items (`{ label, icon, onClick, danger, hidden, disabled }`); an empty list renders nothing.
 * States: `loading` shows skeleton rows shaped like the table, `error` an ErrorState with retry, no rows the `empty` state.
 * The scroll box is a labelled, focusable region so keyboard users can pan it on small screens; the header stays in view.
 */
export default function DataTable({
  caption, columns, rows, rowKey = (row) => row.id, loading = false, error = null, onRetry, empty,
  rowActions, actionsLabel = (row) => `خيارات ${row.fullName || row.name || row.title || ''}`.trim(),
  skeletonRows = 6, maxHeight = 'max-h-[70vh]', footer, dense = false, minWidth = 'min-w-[640px]', className = '',
}) {
  const [sort, setSort] = useState({ key: null, direction: 'none' })
  const sorted = useMemo(
    () => sortRows(rows || [], columns.find((c) => c.key === sort.key), sort.direction),
    [rows, columns, sort],
  )
  const toggleSort = (key) => setSort((s) => (s.key !== key
    ? { key, direction: 'ascending' }
    : s.direction === 'ascending' ? { key, direction: 'descending' } : { key: null, direction: 'none' }))

  if (error && !rows?.length) return <div className={`card ${className}`}><ErrorState message={error} onRetry={onRetry} /></div>
  if (!loading && !sorted.length) {
    return <div className={`card ${className}`}><EmptyState {...(empty || { title: 'لا توجد بيانات' })} /></div>
  }

  const pad = dense ? 'px-4 py-2.5' : 'px-4 py-3'
  const showSkeleton = loading && !sorted.length

  return (
    <div className={`card overflow-hidden ${className}`}>
      <div role="region" aria-label={caption} tabIndex={0} aria-busy={loading || undefined}
        className={`overflow-auto focus-visible:outline-offset-[-3px] ${maxHeight}`}>
        <table className={`w-full border-collapse text-sm ${minWidth}`}>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => {
                const direction = sort.key === c.key ? sort.direction : 'none'
                const Icon = SORT_ICON[direction]
                return (
                  <th key={c.key} scope="col" aria-sort={c.sortable ? direction : undefined}
                    className={`sticky top-0 z-10 whitespace-nowrap border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-xs font-semibold text-ink-600 ${ALIGN[c.align] || ALIGN.start} ${c.headerClassName || ''}`}>
                    {c.sortable ? (
                      <button type="button" onClick={() => toggleSort(c.key)}
                        className="-mx-2 inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 hover:bg-ink-100 hover:text-ink-900">
                        {c.header}<Icon size={13} aria-hidden="true" className={direction === 'none' ? 'text-ink-400' : 'text-brand-700'} />
                      </button>
                    ) : c.header}
                  </th>
                )
              })}
              {rowActions && <th scope="col" className="sticky top-0 z-10 w-12 border-b border-ink-200 bg-ink-50 px-2"><span className="sr-only">إجراءات</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {showSkeleton
              ? Array.from({ length: skeletonRows }, (_, r) => (
                <tr key={r}>
                  {columns.map((c, i) => <td key={c.key} className={pad}><Skeleton className={`h-4 ${SKELETON_WIDTHS[(i + r) % SKELETON_WIDTHS.length]}`} /></td>)}
                  {rowActions && <td className="px-2" />}
                </tr>
              ))
              : sorted.map((row) => {
                const items = rowActions ? rowActions(row).filter((i) => i && !i.hidden) : []
                return (
                  <tr key={rowKey(row)} className="transition-colors hover:bg-brand-50/40">
                    {columns.map((c) => (
                      <td key={c.key} className={`${pad} text-ink-700 ${ALIGN[c.align] || ALIGN.start} ${c.className || ''}`}>
                        {c.cell ? c.cell(row) : (row[c.key] ?? '—')}
                      </td>
                    ))}
                    {rowActions && <td className="px-2 py-1 text-end">{items.length > 0 && <ActionMenu items={items} label={actionsLabel(row)} />}</td>}
                  </tr>
                )
              })}
          </tbody>
        </table>
        {showSkeleton && <span className="sr-only" role="status">جارٍ التحميل</span>}
      </div>
      {footer && <div className="border-t border-ink-200 px-4 py-3">{footer}</div>}
    </div>
  )
}
