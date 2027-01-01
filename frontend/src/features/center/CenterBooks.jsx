import { useCallback, useState } from 'react'
import { Plus } from 'lucide-react'
import api from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import PageHero from '../../components/shell/PageHero'
import { EmptyState, Resource, Skeleton } from '../../components/ui'
import BookModal from './BookModal'
import BookTile from './BookTile'
import Paged from '../_shared/Paged'
import { ActionNotice } from './centerUi'
import DeliverBox from './DeliverBox'
import ReservationsPanel from './ReservationsPanel'
import ReserveModal from './ReserveModal'
import { useConfirm } from '../_shared/useConfirm'
import { useDeskAction } from './useDeskAction'
import { money } from './centerUtils'

const NO_FILTER = { status: 'RESERVED', q: '', bookId: '' }

/**
 * The center's books and notes as cards, each with its release day and copies left; the reservations students made
 * from their card's page; and handing a book over against the reservation code.
 */
export default function CenterBooks() {
  const books = useResource('/center/books')
  const reservations = useResource('/center/reservations')
  const teachers = useResource('/center/teachers')
  const [editing, setEditing] = useState(null)
  const [reserveFor, setReserveFor] = useState(null)
  const [filter, setFilter] = useState(NO_FILTER)
  const reloadBooks = books.reload, reloadReservations = reservations.reload
  const reload = useCallback(() => Promise.all([reloadBooks(), reloadReservations()]), [reloadBooks, reloadReservations])
  const desk = useDeskAction(reload)
  const [ask, dialog] = useConfirm()

  const deliverByCode = (code) => desk.run({
    key: 'deliver', call: () => api.post('/center/reservations/deliver', { code }), fail: 'تعذّر التسليم',
    ok: (r) => `اتسلم «${r.bookTitle}» لـ ${r.studentName} — ${money(r.price)}`,
  })
  const deliver = (r) => desk.run({ key: `d${r.id}`, call: () => api.post(`/center/reservations/${r.id}/deliver`), ok: `اتسلم «${r.bookTitle}» لـ ${r.studentName}`, fail: 'تعذّر التسليم' })
  const cancel = (r) => ask({ title: `تلغي حجز ${r.studentName}؟`, text: `الكتاب «${r.bookTitle}» هيرجع متاح لغيره.`, label: 'الغي الحجز',
    onConfirm: () => desk.run({ key: `c${r.id}`, call: () => api.post(`/center/reservations/${r.id}/cancel`), ok: 'اتلغى الحجز', fail: 'تعذّر الإلغاء' }) })
  const remove = (b) => ask({ title: `تمسح «${b.title}»؟`, label: 'امسح الكتاب',
    onConfirm: () => desk.run({ call: () => api.delete(`/center/books/${b.id}`), ok: 'اتمسح الكتاب', fail: 'تعذّر المسح' }) })
  const saved = async (close, message) => { close(null); await reload(); desk.say(message) }

  return (
    <div className="space-y-6">
      {dialog}
      <PageHero actions={<button type="button" className="btn-primary" onClick={() => setEditing({})}><Plus size={18} aria-hidden="true" /> كتاب جديد</button>} />
      <DeliverBox onDeliver={deliverByCode} pending={desk.busyKey === 'deliver'} />
      <ActionNotice notice={desk.notice} />

      <section className="space-y-4">
        <div>
          <h2 className="section-title">الكتب والملازم</h2>
          <p className="mt-0.5 text-sm text-ink-600">الطالب بيشوفهم كروت في صفحة الكارت بتاعه ويحجز منها ويستلم كود الحجز.</p>
        </div>
        <Resource resource={books} skeleton={<BooksSkeleton />}
          empty={<div className="card"><EmptyState topic="courses" title="لسه مفيش كتب" hint="ضيف كتاب أو ملزمة بميعاد نزولها" /></div>}>
          {(list) => (
            <Paged items={list} size={8} noun="كتاب">
            {(shown) => <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {shown.map((b) => (
                <BookTile key={b.id} book={b} onReserve={() => setReserveFor(b)} onEdit={() => setEditing(b)} onRemove={() => remove(b)}
                  onShowReservations={() => setFilter((f) => ({ ...f, bookId: String(b.id), status: '' }))} />
              ))}
            </ul>}
            </Paged>
          )}
        </Resource>
      </section>

      <ReservationsPanel resource={reservations} books={books.data || []} filter={filter} onFilter={setFilter}
        busyKey={desk.busyKey} onDeliver={deliver} onCancel={cancel} />

      {editing && <BookModal book={editing} teachers={teachers.data || []} onClose={() => setEditing(null)} onSaved={(msg) => saved(setEditing, msg)} />}
      {reserveFor && <ReserveModal book={reserveFor} onClose={() => setReserveFor(null)}
        onDone={(r) => saved(setReserveFor, `اتحجز لـ ${r.studentName} — كود الحجز ${r.code}`)} />}
    </div>
  )
}

function BooksSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" role="status" aria-label="جارٍ التحميل">
      {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-72 w-full" />)}
    </div>
  )
}
