import { ChevronLeft, ChevronRight } from 'lucide-react'
import { fmtNum } from '../../lib/format'

/** Previous / next for a zero-based server page. In RTL "previous" points right. */
export default function Pagination({ page, totalPages, onChange, summary }) {
  const pages = Math.max(1, totalPages || 1)
  return (
    <nav aria-label="صفحات النتائج" className="flex flex-wrap items-center justify-between gap-3">
      <p className="tabular text-sm text-ink-600">{summary}</p>
      <div className="flex items-center gap-2">
        <button type="button" disabled={page === 0} onClick={() => onChange(page - 1)} aria-label="الصفحة السابقة"
          className="btn-ghost h-11 w-11 !px-0"><ChevronRight size={18} aria-hidden="true" /></button>
        <span className="tabular text-sm font-semibold text-ink-700" aria-current="page">{fmtNum(page + 1)} / {fmtNum(pages)}</span>
        <button type="button" disabled={page + 1 >= pages} onClick={() => onChange(page + 1)} aria-label="الصفحة التالية"
          className="btn-ghost h-11 w-11 !px-0"><ChevronLeft size={18} aria-hidden="true" /></button>
      </div>
    </nav>
  )
}
