import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react'
import ActionMenu from '../../components/ActionMenu'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui'
import Pagination from './Pagination'
import { fmtNum } from '../../lib/format'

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

const cellOf = (c, row) => (c.cell ? c.cell(row) : (row[c.key] ?? '—'))

/** Phones: each row as a stacked record. `primary` columns form its heading, `hideOnMobile` ones are left out. */
function MobileRecords({ columns, rows, rowKey, rowActions, actionsLabel }) {
  const primary = columns.filter((c) => c.primary)
  const heading = primary.length ? primary : columns.slice(0, 1)
  const details = columns.filter((c) => !heading.includes(c) && !c.hideOnMobile)
  return (
    <ul className="divide-y divide-ink-100 sm:hidden">
      {rows.map((row) => {
        const items = rowActions ? rowActions(row).filter((i) => i && !i.hidden) : []
        return (
          <li key={rowKey(row)} className="px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">{heading.map((c) => <div key={c.key} className="min-w-0">{cellOf(c, row)}</div>)}</div>
              {items.length > 0 && <ActionMenu items={items} label={actionsLabel(row)} />}
            </div>
            {details.length > 0 && (
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {details.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-xs text-ink-500">{c.header}</dt>
                    <dd className="mt-0.5 min-w-0 text-ink-800">{cellOf(c, row)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * The one table for the app.
 *
 * columns: [{ key, header, cell?(row), align?: 'start'|'center'|'end', sortable?, sortValue?(row), className?, headerClassName?,
 *             primary?, hideOnMobile? }]
 * rowActions(row) returns ActionMenu items (`{ label, icon, onClick, danger, hidden, disabled }`); an empty list renders nothing.
 * States: `loading` shows skeleton rows shaped like the table, `error` an ErrorState with retry, no rows the empty state —
 * `topic` (students, courses, exams, payments, attendance, messages, search, generic) picks its illustration, `empty`
 * sets its title, hint and action.
 * Lists longer than `pageSize` rows are paged (pass `null` for a list that must print or show whole). `maxHeight={null}` lets a table inside a modal use the modal's own scroll.
 * On phones (below `sm`) rows render as stacked records unless `stackOnMobile={false}`.
 */
export default function DataTable({
  caption, columns, rows, rowKey = (row) => row.id, loading = false, error = null, onRetry, empty, topic = 'generic',
  rowActions, actionsLabel = (row) => `خيارات ${row.fullName || row.name || row.title || ''}`.trim(),
  skeletonRows = 6, maxHeight = 'max-h-[70vh]', footer, dense = false, minWidth = 'min-w-[640px]', className = '',
  pageSize = 25, stackOnMobile = true,
}) {
  const [sort, setSort] = useState({ key: null, direction: 'none' })
  const [page, setPage] = useState(0)
  const sorted = useMemo(
    () => sortRows(rows || [], columns.find((c) => c.key === sort.key), sort.direction),
    [rows, columns, sort],
  )
  const totalPages = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1
  useEffect(() => { if (page >= totalPages) setPage(0) }, [page, totalPages])
  // A new filter starts from the first page; adding or removing one row does not move the reader.
  const count = useRef(sorted.length)
  useEffect(() => {
    if (Math.abs(sorted.length - count.current) > 1) setPage(0)
    count.current = sorted.length
  }, [sorted.length])
  const visible = pageSize ? sorted.slice(page * pageSize, (page + 1) * pageSize) : sorted

  const toggleSort = (key) => { setPage(0); setSort((s) => (s.key !== key
    ? { key, direction: 'ascending' }
    : s.direction === 'ascending' ? { key, direction: 'descending' } : { key: null, direction: 'none' })) }

  if (error && !rows?.length) return <div className={`card ${className}`}><ErrorState message={error} onRetry={onRetry} /></div>
  if (!loading && !sorted.length) {
    return <div className={`card ${className}`}><EmptyState topic={topic} title="لا توجد بيانات" {...empty} /></div>
  }

  const pad = dense ? 'px-4 py-2.5' : 'px-4 py-3'
  const showSkeleton = loading && !sorted.length
  const stack = stackOnMobile && !showSkeleton

  return (
    <div className={`card overflow-hidden ${className}`}>
      {stack && <MobileRecords columns={columns} rows={visible} rowKey={rowKey} rowActions={rowActions} actionsLabel={actionsLabel} />}
      <div role="region" aria-label={caption} tabIndex={0} aria-busy={loading || undefined}
        className={`overflow-auto focus-visible:outline-offset-[-3px] ${maxHeight || ''} ${stack ? 'hidden sm:block' : ''}`}>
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
              : visible.map((row) => {
                const items = rowActions ? rowActions(row).filter((i) => i && !i.hidden) : []
                return (
                  <tr key={rowKey(row)} className="transition-colors hover:bg-brand-50/40">
                    {columns.map((c) => (
                      <td key={c.key} className={`${pad} text-ink-700 ${ALIGN[c.align] || ALIGN.start} ${c.className || ''}`}>{cellOf(c, row)}</td>
                    ))}
                    {rowActions && <td className="px-2 py-1 text-end">{items.length > 0 && <ActionMenu items={items} label={actionsLabel(row)} />}</td>}
                  </tr>
                )
              })}
          </tbody>
        </table>
        {showSkeleton && <span className="sr-only" role="status">جارٍ التحميل</span>}
      </div>
      {(footer || totalPages > 1) && (
        <div className="space-y-3 border-t border-ink-200 px-4 py-3">
          {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onChange={setPage} summary={`${fmtNum(sorted.length)} صف`} />}
          {footer}
        </div>
      )}
    </div>
  )
}
