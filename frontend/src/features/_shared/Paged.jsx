import { useEffect, useRef, useState } from 'react'
import Pagination from './Pagination'
import { fmtNum } from '../../lib/format'

/**
 * Pages a long list of cards that is already in the browser: `<Paged items={list} noun="واجب">{(rows) => …}</Paged>`.
 * Renders no controls while everything fits on one page. Changing `resetKey` (the filters) goes back to the start.
 */
export default function Paged({ items, size = 12, noun = 'عنصر', resetKey, children }) {
  const top = useRef(null)
  const [page, setPage] = useState(0)
  useEffect(() => { setPage(0) }, [resetKey])
  const pages = Math.max(1, Math.ceil(items.length / size))
  const at = Math.min(page, pages - 1)
  const go = (next) => {
    setPage(next)
    top.current?.scrollIntoView({ block: 'start' })
  }
  return (
    <div ref={top} className="scroll-mt-24 space-y-4">
      {children(items.slice(at * size, (at + 1) * size))}
      {pages > 1 && <Pagination page={at} totalPages={pages} onChange={go} summary={`${fmtNum(items.length)} ${noun}`} />}
    </div>
  )
}
