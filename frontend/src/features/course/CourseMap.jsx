import { ArrowDown, ArrowRight, ArrowUp, BookOpen, CheckCircle2, ChevronLeft, Clock, Files, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { fmtDate } from '../../lib/format'
import ActionMenu from '../../components/ActionMenu'
import Pinned from '../../components/board/Pinned'
import { EmptyState, ProgressBar } from '../../components/ui'

/**
 * A course, one step at a time: its units (e.g. «الجبر», «الهندسة»), then a unit's lessons, then a lesson (shown by
 * LessonWorkspace). Staff build it here too: add, rename, delete and reorder units and the lessons inside them.
 */

const ordinal = (n) => n.toLocaleString('ar-EG')
const minutes = (lessons) => lessons.reduce((sum, l) => sum + (Number(l.durationMin) || 0), 0)
const doneIn = (lessons, progress) => lessons.filter(l => progress.some(p => p.lessonId === l.id && p.completed)).length
const upcoming = (l) => l.releaseAt && new Date(l.releaseAt) > new Date()

/** Swaps an item with its neighbour and saves the new order. */
async function move(url, items, index, step, onDone, onError) {
  const target = index + step
  if (target < 0 || target >= items.length) return
  const ids = items.map(i => i.id)
  ;[ids[index], ids[target]] = [ids[target], ids[index]]
  try { await api.put(url, { ids }); onDone() }
  catch (e) { onError(apiErrorMessage(e, 'تعذّر تغيير الترتيب')) }
}

/** The student's next step, pinned above the units: the first lesson they have not finished. */
function ResumeSheet({ lesson, onOpen }) {
  return (
    <Pinned as="button" type="button" magnet="mint" onClick={onOpen} className="mt-2 flex w-full items-center gap-4 p-4 text-start sm:p-5">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Play size={20} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <b className="block font-display text-lg font-extrabold text-ink-900">كمّل من حيث وقفت</b>
        <span className="block truncate text-sm font-semibold text-ink-700">{lesson.title}</span>
        <span className="block truncate text-xs text-ink-500">{lesson.moduleTitle}</span>
      </span>
      <ChevronLeft size={20} className="shrink-0 text-brand-600" aria-hidden="true" />
    </Pinned>
  )
}

function UnitCard({ unit, index, done, staff, student, onOpen, actions }) {
  const mins = minutes(unit.lessons)
  return (
    <li className="card-interactive relative">
      <button type="button" onClick={onOpen} className="block h-full w-full rounded-2xl p-5 text-start">
        <span className="flex items-start gap-3 pe-10">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 font-display text-lg font-extrabold text-brand-700" aria-hidden="true">{ordinal(index + 1)}</span>
          <span className="min-w-0">
            <span className="sr-only">الوحدة {ordinal(index + 1)}: </span>
            <b className="block font-display text-lg font-bold leading-snug text-ink-900">{unit.title}</b>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
              <span className="inline-flex items-center gap-1"><BookOpen size={13} aria-hidden="true" /> {ordinal(unit.lessons.length)} درس</span>
              {mins > 0 && <span className="inline-flex items-center gap-1"><Clock size={13} aria-hidden="true" /> {ordinal(mins)} دقيقة</span>}
            </span>
          </span>
        </span>
        {student && unit.lessons.length > 0 && (
          <span className="mt-4 block">
            <ProgressBar value={(done / unit.lessons.length) * 100} label={`تقدّمك في ${unit.title}`} />
            <span className="mt-1.5 block text-xs text-ink-500">{ordinal(done)} من {ordinal(unit.lessons.length)} خلصتهم</span>
          </span>
        )}
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-brand-700">ادخل الوحدة <ChevronLeft size={16} aria-hidden="true" /></span>
      </button>
      {staff && <span className="absolute end-2 top-3">{actions}</span>}
    </li>
  )
}

export function UnitsOverview({ course, progress, staff, student, resume, onOpenUnit, onOpenLesson, onModal, onChanged, onError }) {
  const units = course.modules
  const orderUrl = `/courses/${course.summary.id}/modules/order`
  if (!units.length) return (
    <div className="card">
      <EmptyState topic="courses" title="لسه مفيش وحدات" hint={staff ? 'ابدأ بإضافة أول وحدة — مثلاً «الجبر» (الترقيم بيتحط لوحده) — وبعدين ضيف دروسها جواها.' : 'المدرس لسه بيجهّز محتوى الكورس.'} />
    </div>
  )
  return (
    <div className="space-y-6">
      {student && resume && <ResumeSheet lesson={resume} onOpen={() => onOpenLesson(resume)} />}
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {units.map((m, i) => (
          <UnitCard key={m.id} unit={m} index={i} done={doneIn(m.lessons, progress)} staff={staff} student={student}
            onOpen={() => onOpenUnit(m.id)}
            actions={staff && (
              <ActionMenu label={`خيارات ${m.title}`} items={[
                { label: 'تعديل الاسم', icon: Pencil, onClick: () => onModal({ type: 'editModule', module: m }) },
                { label: 'تقديمها', icon: ArrowUp, hidden: i === 0, onClick: () => move(orderUrl, units, i, -1, onChanged, onError) },
                { label: 'تأخيرها', icon: ArrowDown, hidden: i === units.length - 1, onClick: () => move(orderUrl, units, i, 1, onChanged, onError) },
                { label: 'حذف الوحدة', icon: Trash2, danger: true, onClick: () => onModal({ type: 'deleteModule', module: m }) },
              ]} />
            )} />
        ))}
      </ul>
    </div>
  )
}

export function UnitLessons({ unit, index, progress, staff, student, onBack, onOpenLesson, onModal, onChanged, onError }) {
  const lessons = unit.lessons
  const orderUrl = `/courses/modules/${unit.id}/lessons/order`
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <button type="button" onClick={onBack} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-ink-600 hover:text-brand-700"><ArrowRight size={16} aria-hidden="true" /> كل الوحدات</button>
          <h3 className="font-display text-xl font-extrabold text-ink-900"><span className="text-brand-700">الوحدة {ordinal(index + 1)}:</span> {unit.title}</h3>
          <p className="mt-1 text-sm text-ink-500">{ordinal(lessons.length)} درس{minutes(lessons) > 0 ? ` · ${ordinal(minutes(lessons))} دقيقة` : ''}{student && lessons.length ? ` · خلصت ${ordinal(doneIn(lessons, progress))}` : ''}</p>
        </div>
        {staff && <button type="button" className="btn-primary" onClick={() => onModal({ type: 'lesson', moduleId: unit.id })}><Plus size={17} aria-hidden="true" /> درس جديد في الوحدة</button>}
      </div>
      {!lessons.length ? (
        <div className="card"><EmptyState compact topic="courses" title="لسه مفيش دروس في الوحدة دي" hint={staff ? 'ضيف أول درس، وبعدين ارفع فيديوهاته وملفاته من جوه الدرس.' : 'الدروس قيد التجهيز.'} /></div>
      ) : (
        <ol className="card divide-y divide-ink-100">
          {lessons.map((l, j) => {
            const done = progress.some(p => p.lessonId === l.id && p.completed)
            return (
              <li key={l.id} className="flex items-center gap-1 pe-2">
                <button type="button" onClick={() => onOpenLesson(l)} className="flex min-w-0 flex-1 items-center gap-4 p-4 text-start transition first:rounded-s-2xl hover:bg-ink-50">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl font-display text-sm font-extrabold ${done ? 'bg-emerald-50 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}>
                    {done ? <><CheckCircle2 size={19} aria-hidden="true" /><span className="sr-only">مكتمل</span></> : ordinal(j + 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-ink-900">{l.title}</b>
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-ink-500">
                      {l.durationMin > 0 && <span className="inline-flex items-center gap-1"><Clock size={12} aria-hidden="true" /> {ordinal(l.durationMin)} دقيقة</span>}
                      <span className="inline-flex items-center gap-1"><Files size={12} aria-hidden="true" /> {ordinal(l.materials.length)} ملف</span>
                      {staff && upcoming(l) && <span className="font-bold text-amber-700">هيتفتح {fmtDate(l.releaseAt)}</span>}
                    </span>
                  </span>
                  <ChevronLeft size={18} className="shrink-0 text-ink-400" aria-hidden="true" />
                </button>
                {staff && (
                  <ActionMenu label={`خيارات ${l.title}`} items={[
                    { label: 'تعديل الدرس', icon: Pencil, onClick: () => onModal({ type: 'editLesson', lesson: l }) },
                    { label: 'تقديمه', icon: ArrowUp, hidden: j === 0, onClick: () => move(orderUrl, lessons, j, -1, onChanged, onError) },
                    { label: 'تأخيره', icon: ArrowDown, hidden: j === lessons.length - 1, onClick: () => move(orderUrl, lessons, j, 1, onChanged, onError) },
                    { label: 'حذف الدرس', icon: Trash2, danger: true, onClick: () => onModal({ type: 'deleteLesson', lesson: l }) },
                  ]} />
                )}
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
