import { BookOpen } from 'lucide-react'
import { coverOf } from './centerUtils'

/** A generated cover in one of the brand's inks: the title, the subject and the teacher. No image upload needed. */
export default function BookCover({ book, className = '' }) {
  return (
    <div className={`relative overflow-hidden text-white ${coverOf(book.id)} ${className}`}>
      <div className="absolute inset-y-0 start-0 w-3 bg-ink-950/20" aria-hidden="true" />
      <div className="relative flex h-full flex-col justify-between p-4 ps-6">
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
          <BookOpen size={12} aria-hidden="true" /> {book.subject || 'ملزمة'}
        </span>
        <div>
          <p className="line-clamp-3 font-display text-lg font-extrabold leading-7">{book.title}</p>
          {book.teacherName && <p className="mt-1 text-xs font-semibold text-white/85">{book.teacherName}</p>}
        </div>
      </div>
    </div>
  )
}
