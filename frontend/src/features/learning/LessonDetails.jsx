import { useId, useState } from 'react'
import { BookOpen, CheckCircle2, Clock, Files, Plus, Users } from 'lucide-react'
import { fmtDate } from '../../lib/format'
import { attachments } from './lessonMedia'
import LessonAbout from './LessonAbout'
import LessonFiles from './LessonFiles'
import LessonLearners from './LessonLearners'

function LessonAction({ student, staff, saved, saving, onMarkDone, onAddMaterial }) {
  if (student) return (
    <button type="button" className={saved?.completed ? 'btn-soft' : 'btn-primary'} disabled={saving || saved?.completed} onClick={onMarkDone}>
      <CheckCircle2 size={17} aria-hidden="true" />
      {saved?.completed ? 'أكملت هذا الدرس' : saving ? 'جارٍ الحفظ...' : 'تحديد الدرس كمكتمل'}
    </button>
  )
  if (staff) return <button type="button" className="btn-primary" onClick={onAddMaterial}><Plus size={17} aria-hidden="true" /> فيديو / ملف جديد</button>
  return null
}

/** Everything under the player: the lesson's title and main action, then its text, files and (for staff) learners. */
export default function LessonDetails({ lesson, course, materials, learners, watchLog, lessonCount, nextLesson, student, staff, saved, saving,
  onMarkDone, onAddMaterial, onOpenLesson, onReload, onNotice }) {
  const [tab, setTab] = useState('about')
  const baseId = useId()
  const tabs = [
    ['about', 'عن الدرس', BookOpen],
    ['files', `ملفات الدرس (${attachments(materials).length})`, Files],
    ...(staff ? [['learners', `متابعة الطلاب (${learners.length})`, Users]] : []),
  ]
  // Right goes to the previous tab: the row reads from the right.
  const onKeyDown = (e) => {
    const at = tabs.findIndex(([key]) => key === tab)
    const to = { ArrowLeft: (at + 1) % tabs.length, ArrowRight: (at + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    setTab(tabs[to][0])
    document.getElementById(`${baseId}-${tabs[to][0]}`)?.focus()
  }
  return (
    <section className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-extrabold text-ink-900">{lesson.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
            <span>{lesson.moduleTitle}</span>
            <span className="inline-flex items-center gap-1.5"><Clock size={13} aria-hidden="true" /> {lesson.durationMin} دقيقة</span>
            {lesson.createdAt && <span>رُفع بتاريخ {fmtDate(lesson.createdAt)}</span>}
          </p>
        </div>
        <LessonAction student={student} staff={staff} saved={saved} saving={saving} onMarkDone={onMarkDone} onAddMaterial={onAddMaterial} />
      </div>
      <div role="tablist" aria-label="تفاصيل الدرس" onKeyDown={onKeyDown} className="mt-6 flex flex-wrap gap-2 border-b border-ink-100 pb-3">
        {tabs.map(([key, label, Icon]) => (
          <button key={key} type="button" role="tab" id={`${baseId}-${key}`} aria-selected={tab === key} aria-controls={`${baseId}-panel`}
            tabIndex={tab === key ? 0 : -1} onClick={() => setTab(key)} className={tab === key ? 'btn-soft' : 'btn-ghost'}>
            <Icon size={16} aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-${tab}`} className="pt-5">
        {tab === 'about' && <LessonAbout lesson={lesson} course={course} staff={staff} nextLesson={student ? nextLesson : null}
          onOpenLesson={onOpenLesson} onReload={onReload} onNotice={onNotice} />}
        {tab === 'files' && <LessonFiles materials={materials} staff={staff} />}
        {tab === 'learners' && <LessonLearners learners={learners} lessonCount={lessonCount} watchLog={watchLog} />}
      </div>
    </section>
  )
}
