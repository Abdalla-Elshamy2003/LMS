import { PackageCheck, Search, XCircle } from 'lucide-react'
import { Resource, SkeletonList, Spinner, Tag } from '../../components/ui'
import { RESERVATION_STATUS } from './books.config'
import { Code, DataTable, EmptyLine, IconButton, Money, Panel, Td } from './centerUi'
import { cairoToday, fmtClock, fmtDay } from './centerUtils'

const COLUMNS = ['الكود', 'الطالب', 'الكتاب', 'السعر', 'الحالة', '']

/** Every reservation, filtered by code or name, book and status; a reserved one is handed over or cancelled here. */
export default function ReservationsPanel({ resource, books, filter, onFilter, busyKey, onDeliver, onCancel }) {
  const set = (key) => (e) => onFilter({ ...filter, [key]: e.target.value })
  const today = cairoToday()
  const needle = filter.q.trim().toLowerCase()
  const visible = (r) => (!filter.status || r.status === filter.status) && (!filter.bookId || String(r.bookId) === filter.bookId)
    && (!needle || r.code.toLowerCase().includes(needle) || r.studentName.toLowerCase().includes(needle) || r.studentCode === needle)

  return (
    <Panel title="الحجوزات" flush>
      <div className="flex flex-wrap items-center gap-3 border-b border-ink-200 px-4 pb-4 sm:px-6">
        <div className="relative min-w-0 flex-1 basis-52">
          <Search size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input type="search" className="input ps-11" placeholder="كود الحجز أو اسم الطالب" value={filter.q} onChange={set('q')} aria-label="بحث في الحجوزات" />
        </div>
        <select className="input w-auto min-w-0 max-w-full flex-1 basis-36 sm:flex-none" value={filter.bookId} onChange={set('bookId')} aria-label="الكتاب">
          <option value="">كل الكتب</option>
          {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
        </select>
        <select className="input w-auto min-w-0 max-w-full flex-1 basis-36 sm:flex-none" value={filter.status} onChange={set('status')} aria-label="الحالة">
          <option value="">كل الحالات</option>
          {Object.entries(RESERVATION_STATUS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>

      <Resource resource={resource} skeleton={<div className="p-4 sm:p-6"><SkeletonList rows={3} className="h-12" /></div>}>
        {(all) => {
          const rows = all.filter(visible)
          if (rows.length === 0) return <div className="p-4 sm:p-6"><EmptyLine>مفيش حجوزات هنا.</EmptyLine></div>
          return (
            <DataTable columns={COLUMNS}>
              {rows.map((r) => {
                const status = RESERVATION_STATUS[r.status] || { label: r.status, tone: 'neutral' }
                const delivering = busyKey === `d${r.id}`
                return (
                  <tr key={r.id}>
                    <Td><Code className="text-xs font-bold text-brand-800">{r.code}</Code></Td>
                    <Td><b className="font-semibold text-ink-900">{r.studentName}</b><span className="block text-xs text-ink-600"><Code>{r.studentCode}</Code> · {r.teacherName}</span></Td>
                    <Td>{r.bookTitle}{r.releaseDate > today && <span className="block text-xs text-brand-800">ينزل {fmtDay(r.releaseDate, false)}</span>}</Td>
                    <Td><Money value={r.price} /></Td>
                    <Td><Tag tone={status.tone}>{status.label}</Tag>{r.deliveredAt && <span className="mt-0.5 block text-xs text-ink-600">{fmtClock(r.deliveredAt)}</span>}</Td>
                    <Td>
                      {r.status === 'RESERVED' && (
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" className="btn-soft px-4" disabled={delivering} onClick={() => onDeliver(r)}>
                            {delivering ? <Spinner className="h-4 w-4" /> : <PackageCheck size={16} aria-hidden="true" />} سلّم
                          </button>
                          <IconButton label={`إلغاء حجز ${r.studentName}`} icon={XCircle} tone="danger" disabled={busyKey === `c${r.id}`} onClick={() => onCancel(r)} />
                        </div>
                      )}
                    </Td>
                  </tr>
                )
              })}
            </DataTable>
          )
        }}
      </Resource>
    </Panel>
  )
}
