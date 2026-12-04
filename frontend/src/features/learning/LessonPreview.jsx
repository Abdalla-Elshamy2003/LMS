import { Clock, Files, Play, ShieldCheck, Video } from 'lucide-react'
import { attachments } from './lessonMedia'

function Fact({ icon: Icon, value, label }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 p-3">
      <Icon size={18} className="shrink-0 text-mint-300" aria-hidden="true" />
      <span className="min-w-0 text-sm">
        <b className="block">{value}</b>
        <span className="block text-xs text-brand-100">{label}</span>
      </span>
    </li>
  )
}

/** What a student sees before pressing play: what the lesson is, how long, and what comes with it. */
export default function LessonPreview({ lesson, course, videos, materials, onStart }) {
  return (
    <div className="ink-field-navy absolute inset-0 overflow-y-auto p-5 sm:p-9">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center">
        <h3 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">{lesson.title}</h3>
        <p className="mt-1 text-sm font-semibold text-mint-200">{lesson.moduleTitle} · {course.summary.subject}</p>
        <p className="mt-4 max-w-2xl whitespace-pre-wrap text-sm leading-7 text-brand-100">
          {lesson.contentText || course.description || 'راجع عنوان الدرس والمواد المرفقة، وجهّز ملاحظاتك قبل بدء الشرح.'}
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          <Fact icon={Clock} value={`${lesson.durationMin} دقيقة`} label="مدة الدرس المتوقعة" />
          <Fact icon={Video} value={`${videos.length} فيديو`} label="شرح متاح للمشاهدة" />
          <Fact icon={Files} value={`${attachments(materials).length} ملف`} label="للمراجعة والتطبيق" />
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {videos.length > 0 && (
            <button type="button" onClick={onStart} className="btn-primary btn-lg"><Play size={18} aria-hidden="true" /> ابدأ المشاهدة</button>
          )}
          <span className="inline-flex items-center gap-2 text-xs text-brand-100">
            <ShieldCheck size={15} className="shrink-0 text-mint-300" aria-hidden="true" /> الدخول للدرس متاح للمشتركين في الكورس من حساباتهم فقط
          </span>
        </div>
      </div>
    </div>
  )
}
