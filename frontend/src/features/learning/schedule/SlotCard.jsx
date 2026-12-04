import { Clock3, ExternalLink, MapPin, Pencil, Video } from 'lucide-react'
import { MODE, localTime } from './schedule.config'

/** One weekly slot: subject, title, time, place and teacher. `onEdit` shows the edit control for managers. */
export default function SlotCard({ slot, compact = false, onEdit }) {
  const PlaceIcon = slot.deliveryMode === 'ONLINE' ? Video : MapPin
  return (
    <article className={`rounded-2xl border border-ink-200 bg-white shadow-soft ${compact ? 'p-3' : 'p-4'}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-bold text-ink-600">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: slot.color }} />
            <span className="truncate">{slot.subject}</span>
          </p>
          <p className={`mt-1 font-bold text-ink-900 ${compact ? 'text-sm' : 'text-base'}`}>{slot.title}</p>
        </div>
        {onEdit && (
          <button type="button" aria-label={`تعديل ${slot.title}`} onClick={() => onEdit(slot)}
            className="-me-1.5 -mt-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-brand-700">
            <Pencil size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <p className="tabular mt-2 flex items-center gap-1.5 text-xs font-semibold text-ink-700">
        <Clock3 size={13} aria-hidden="true" /> {localTime(slot.startTime)} — {localTime(slot.endTime)}
      </p>
      <p className="mt-1.5 flex items-start gap-1.5 text-xs text-ink-500">
        <PlaceIcon size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>{slot.roomName || MODE[slot.deliveryMode]} · {slot.teacherName}</span>
      </p>
      {slot.learnerNames && <p className="mt-2 rounded-lg bg-ink-50 px-2 py-1 text-xs font-semibold text-ink-600">الطالب: {slot.learnerNames}</p>}
      {slot.meetingUrl && (
        <a href={slot.meetingUrl} target="_blank" rel="noreferrer" className="btn-soft btn-sm mt-3">
          دخول الحصة <ExternalLink size={13} aria-hidden="true" />
        </a>
      )}
    </article>
  )
}
