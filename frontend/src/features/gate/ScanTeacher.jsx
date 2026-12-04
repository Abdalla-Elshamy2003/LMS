import { GraduationCap } from 'lucide-react'

function TeacherPhoto({ teacher, className, iconSize }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden bg-brand-600 text-white ${className}`}>
      {teacher.photoUrl
        ? <img src={teacher.photoUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
        : <GraduationCap size={iconSize} aria-hidden="true" />}
    </span>
  )
}

/** Who the attendance was just recorded with — shown large, so a student with several teachers is never mixed up. */
export function TeacherBadge({ teacher, className = '' }) {
  if (!teacher) return null
  return (
    <div className={`flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-3 text-start ${className}`}>
      <TeacherPhoto teacher={teacher} className="h-14 w-14 rounded-2xl" iconSize={24} />
      <span className="min-w-0">
        <span className="block text-xs font-bold text-brand-800">اتسجل عند</span>
        <span className="block truncate font-display text-lg font-bold text-ink-900">{teacher.name}</span>
        {teacher.subject && <span className="block text-xs text-ink-600">مادة {teacher.subject}</span>}
      </span>
    </div>
  )
}

/**
 * The card belongs to a student several of the scanner's teachers share (head office at the door): nothing is
 * recorded until one is picked.
 */
export function TeacherChoices({ result, onPick, busy }) {
  return (
    <div className="text-start">
      <p className="font-display text-xl font-bold text-ink-900">{result.fullName}</p>
      <p className="mt-1 text-sm leading-relaxed text-amber-800">{result.message}</p>
      <div className="mt-4 grid gap-2">
        {result.choices.map((t) => (
          <button key={t.academyId} type="button" disabled={busy} onClick={() => onPick(t.academyId)}
            className="flex min-h-[60px] items-center gap-3 rounded-2xl border border-ink-200 bg-white p-3 text-start shadow-soft transition hover:border-brand-400 hover:bg-brand-50 disabled:opacity-60">
            <TeacherPhoto teacher={t} className="h-11 w-11 rounded-xl" iconSize={20} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-ink-900">{t.name}</span>
              {t.subject && <span className="block text-xs text-ink-600">مادة {t.subject}</span>}
            </span>
            <span className="text-xs font-bold text-brand-700">سجّل هنا</span>
          </button>
        ))}
      </div>
    </div>
  )
}
