import { PackageCheck, Search, XCircle } from 'lucide-react'
import { Spinner, Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { RESERVATION_STATUS } from './books.config'
import { Code, IconButton, Money } from './centerUi'
import { cairoToday, fmtClock, fmtDay } from './centerUtils'

/** Every reservation, filtered by code or name, book and status; a reserved one is handed over or cancelled here. */
export default function ReservationsPanel({ resource, books, filter, onFilter, busyKey, onDeliver, onCancel }) {
  const set = (key) => (e) => onFilter({ ...filter, [key]: e.target.value })
  const today = cairoToday()
  const needle = filter.q.trim().toLowerCase()
  const visible = (r) => (!filter.status || r.status === filter.status) && (!filter.bookId || String(r.bookId) === filter.bookId)
    && (!needle || r.code.toLowerCase().includes(needle) || r.studentName.toLowerCase().includes(needle) || r.studentCode === needle)

  const columns = [
    { key: 'code', header: 'الكود', cell: (r) => <Code className="text-xs font-bold text-brand-800">{r.code}</Code> },
    {
      key: 'student', header: 'الطالب', primary: true,
      cell: (r) => <><b className="font-semibold text-ink-900">{r.studentName}</b><span className="block text-xs text-ink-600"><Code>{r.studentCode}</Code> · {r.teacherName}</span></>,
    },
    { key: 'book', header: 'الكتاب', cell: (r) => <>{r.bookTitle}{r.releaseDate > today && <span className="block text-xs text-brand-800">ينزل {fmtDay(r.releaseDate, false)}</span>}</> },
    { key: 'price', header: 'السعر', cell: (r) => <Money value={r.price} /> },
    {
      key: 'status', header: 'الحالة',
      cell: (r) => {
        const status = RESERVATION_STATUS[r.status] || { label: r.status, tone: 'neutral' }
        return <><Tag tone={status.tone}>{status.label}</Tag>{r.deliveredAt && <span className="mt-0.5 block text-xs text-ink-600">{fmtClock(r.deliveredAt)}</span>}</>
      },
    },
    {
      key: 'actions', header: <span className="sr-only">تسليم أو إلغاء</span>, align: 'end',
      cell: (r) => r.status === 'RESERVED' && (
        <div className="flex items-center justify-end gap-1">
          <button type="button" className="btn-soft px-4" disabled={busyKey === `d${r.id}`} onClick={() => onDeliver(r)}>
            {busyKey === `d${r.id}` ? <Spinner className="h-4 w-4" /> : <PackageCheck size={16} aria-hidden="true" />} سلّم
          </button>
          <IconButton label={`إلغاء حجز ${r.studentName}`} icon={XCircle} tone="danger" disabled={busyKey === `c${r.id}`} onClick={() => onCancel(r)} />
        </div>
      ),
    },
  ]

  return (
    <section className="space-y-3" aria-labelledby="center-reservations">
      <h2 id="center-reservations" className="section-title">الحجوزات</h2>
      <div className="card flex flex-wrap items-center gap-3 p-3 sm:p-4">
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

      <DataTable caption="الحجوزات" columns={columns} rows={(resource.data || []).filter(visible)} topic="courses"
        loading={resource.loading} error={resource.error} onRetry={resource.reload} skeletonRows={3}
        empty={{ title: 'مفيش حجوزات هنا.' }} />
    </section>
  )
}
