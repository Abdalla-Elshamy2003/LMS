import { Link } from 'react-router-dom'
import { GraduationCap, Plus } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useAction, useResource } from '../../hooks/useResource'

const PILL = 'flex min-h-[44px] shrink-0 items-center gap-2 rounded-full text-sm font-semibold transition'

/**
 * "مدرسيني": a student's teachers, one tap apart. Each teacher is a separate space (their own courses, exams,
 * attendance), and the student moves between them with the same account — no second password.
 */
export default function MyTeachersBar() {
  const { switchTeacher } = useAuth()
  const { data: teachers } = useResource('/me/teachers', { initial: [] })
  const open = useAction((teacher) => switchTeacher(teacher.userId, '/app'))
  if (!teachers?.length) return null

  return (
    <nav aria-label="مدرسيني" className="border-t border-ink-200 px-4 py-2 sm:px-6">
      <div className="flex items-center gap-2 overflow-x-auto">
        <span className="shrink-0 text-xs font-bold text-ink-600" aria-hidden="true">مدرسيني</span>
        {teachers.map((t) => (
          <button key={t.userId} type="button" onClick={() => { if (!t.current) open.run(t) }} disabled={open.pending && !t.current}
            aria-current={t.current ? 'true' : undefined} title={t.current ? 'إنت هنا دلوقتي' : `افتح مساحة ${t.name}`}
            className={`${PILL} py-1 pe-4 ps-1 disabled:opacity-60 ${t.current ? 'bg-brand-600 text-white' : 'border border-ink-200 bg-white text-ink-700 hover:border-brand-300 hover:text-brand-700'}`}>
            <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-brand-100 text-brand-700">
              {t.photoUrl
                ? <img src={t.photoUrl} alt="" width="36" height="36" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
                : <GraduationCap size={16} aria-hidden="true" />}
            </span>
            <span className="max-w-[9rem] truncate">{t.subject || t.name}</span>
          </button>
        ))}
        <Link to="/#teachers" className={`${PILL} border border-dashed border-brand-300 px-4 text-brand-700 hover:bg-brand-50`}>
          <Plus size={15} aria-hidden="true" /> مدرس جديد
        </Link>
      </div>
      {open.error && <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">{open.error}</p>}
    </nav>
  )
}
