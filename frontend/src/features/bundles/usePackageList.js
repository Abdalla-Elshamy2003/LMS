import { useState } from 'react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useResource } from '../../hooks/useResource'
import { useDebounced } from '../../hooks/useDebounced'

const SIZE = 25, EXPORT_SIZE = 200

/** One of a package's lists (codes, subscribers), searched, filtered and paged by the server. */
export function usePackageList(url) {
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const term = useDebounced(q.trim(), 300)
  const list = useResource(url, { params: { q: term, status, page, size: SIZE } })
  const total = list.data?.total || 0
  return {
    ...list, rows: list.data?.items, counts: list.data?.counts || {}, q, status, filtered: Boolean(term || status),
    setQ: (v) => { setQ(v); setPage(0) },
    setStatus: (v) => { setStatus(v); setPage(0) },
    clear: () => { setQ(''); setStatus(''); setPage(0) },
    paging: total > SIZE && { page, totalPages: Math.ceil(total / SIZE), onChange: setPage, summary: `${fmtNum(total)} نتيجة` },
  }
}

/** Every row behind the list, not just the page on screen, for copying and for Excel. */
export async function fetchAll(url, params) {
  const rows = []
  for (let page = 0; ; page++) {
    const { data } = await api.get(url, { params: { ...params, page, size: EXPORT_SIZE } })
    rows.push(...data.items)
    if (!data.items.length || rows.length >= data.total) return rows
  }
}
