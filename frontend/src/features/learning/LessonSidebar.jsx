import { BookOpen, CheckCircle2, Play, Plus } from 'lucide-react'
import RowMenu from '../../components/RowMenu'
import { ProgressBar } from '../../components/ui'
import { fmtDate } from '../../lib/format'

/** The unit's lessons beside the player, so the next lesson is one tap away. */
export default function LessonSidebar({ unit, unitIndex, activeId, progress, totals, student, staff, onOpenUnit, onOpenLesson, onModal }) {
  const isDone = (l) => progress.some((p) => p.lessonId === l.id && p.completed)
  return (
    <aside className="card xl:sticky xl:top-24" aria-label="دروس الوحدة">
      <div className="border-b border-ink-100 p-5">
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={onOpenUnit} className="min-h-[44px] min-w-0 text-start hover:text-brand-700">
            <h3 className="truncate font-display text-lg font-bold text-ink-900">{unit.title}</h3>
            <span className="block text-xs font-semibold text-ink-500">الوحدة {(unitIndex + 1).toLocaleString('ar-EG')}</span>
          </button>
          <BookOpen size={19} className="shrink-0 text-brand-600" aria-hidden="true" />
        </div>
        {student && (
          <>
            <p className="my-3 text-xs text-ink-500">{totals.completed} من {totals.lessons} درس مكتمل في الكورس كله</p>
            <ProgressBar value={totals.lessons ? (totals.completed / totals.lessons) * 100 : 0} label="تقدّمك في الكورس" />
          </>
        )}
      </div>
      <ol className="max-h-[70vh] space-y-1 overflow-y-auto p-2">
        {unit.lessons.map((l, j) => {
          const current = activeId === l.id
          return (
            <li key={l.id} className="flex items-start gap-1">
              <button type="button" onClick={() => onOpenLesson(l)} aria-current={current ? 'true' : undefined}
                className={`flex min-w-0 flex-1 items-start gap-3 rounded-xl p-3 text-start transition ${current ? 'bg-brand-50 text-brand-800 ring-1 ring-inset ring-brand-200' : 'text-ink-700 hover:bg-ink-50'}`}>
                {isDone(l)
                  ? <><CheckCircle2 size={18} className="mt-1 shrink-0 text-emerald-600" aria-hidden="true" /><span className="sr-only">مكتمل: </span></>
                  : <Play size={17} className="mt-1 shrink-0" aria-hidden="true" />}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{j + 1}. {l.title}</span>
                  <span className="mt-1 block text-xs text-ink-500">
                    {l.durationMin} دقيقة · {l.materials.length} مادة{l.createdAt && ` · رُفع ${fmtDate(l.createdAt)}`}
                  </span>
                </span>
              </button>
              {staff && (
                <div className="pt-1">
                  <RowMenu label={`خيارات الدرس ${l.title}`}
                    onEdit={() => onModal({ type: 'editLesson', lesson: l })}
                    onDelete={() => onModal({ type: 'deleteLesson', lesson: l })} />
                </div>
              )}
            </li>
          )
        })}
        {staff && (
          <li>
            <button type="button" onClick={() => onModal({ type: 'lesson', moduleId: unit.id })} className="btn-soft mt-2 w-full border border-dashed border-brand-200">
              <Plus size={15} aria-hidden="true" /> إضافة درس للوحدة
            </button>
          </li>
        )}
      </ol>
    </aside>
  )
}
