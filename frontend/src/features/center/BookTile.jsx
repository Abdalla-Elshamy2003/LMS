import { CalendarClock, CheckCircle2, Pencil, Ticket, Trash2 } from 'lucide-react'
import { Card, Tag } from '../../components/ui'
import BookCover from './BookCover'
import { Figure, IconButton, Money } from './centerUi'
import { fmtDay, num } from './centerUtils'

/** One book: its price and release, how many copies are reserved, handed over and left, and its actions. */
export default function BookTile({ book: b, onReserve, onShowReservations, onEdit, onRemove }) {
  return (
    <Card as="li" mark ink="brand" padding="" className="flex flex-col">
      <BookCover book={b} className="h-40" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Money value={b.price} className="font-display text-xl font-extrabold text-ink-900" />
          {b.released
            ? <Tag tone="success" icon={CheckCircle2}>نزل</Tag>
            : <Tag tone="brand" icon={CalendarClock}>ينزل {fmtDay(b.releaseDate, false)}</Tag>}
        </div>
        {(b.grade || !b.active) && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-ink-600">{b.grade}{!b.active && <Tag>مش متاح للحجز</Tag>}</p>
        )}
        <div className="grid grid-cols-3 gap-2">
          <Figure tone="warning" label="محجوز" value={num(b.reserved)} />
          <Figure tone="success" label="اتسلم" value={num(b.delivered)} />
          <Figure label="باقي" value={b.remaining == null ? <span className="text-sm leading-8">من غير حد</span> : num(b.remaining)} />
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          <button type="button" className="btn-soft flex-1 px-4" onClick={onReserve} disabled={!b.active}><Ticket size={16} aria-hidden="true" /> احجز لطالب</button>
          <button type="button" className="btn-ghost px-4" onClick={onShowReservations}>الحجوزات</button>
          <IconButton label={`تعديل ${b.title}`} icon={Pencil} onClick={onEdit} />
          {b.reserved + b.delivered === 0 && <IconButton label={`مسح ${b.title}`} icon={Trash2} tone="danger" onClick={onRemove} />}
        </div>
      </div>
    </Card>
  )
}
