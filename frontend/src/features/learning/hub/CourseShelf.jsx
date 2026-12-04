import { Link } from 'react-router-dom'
import { ArrowLeft, Files, Video } from 'lucide-react'
import { courseHref } from '../../../lib/courseNavigation'
import { Card, ProgressBar } from '../../../components/ui'

/** Flat ink covers, cycled so neighbouring courses are easy to tell apart. */
const COVERS = ['bg-brand-800', 'bg-grape-700', 'bg-mint-800', 'bg-ink-900']
const INKS = ['brand', 'grape', 'mint', 'brand']

const percentDone = (c) => (c.lessonCount ? (c.completedCount / c.lessonCount) * 100 : 0)

function nextLine(c) {
  if (c.nextLessonTitle) return `التالي: ${c.nextLessonTitle}`
  return c.lessonCount ? 'أكملت كل دروس الكورس' : 'المدرس بيجهّز محتوى الكورس'
}

function CourseTile({ course: c, index, role }) {
  const student = role === 'STUDENT'
  const done = percentDone(c)
  return (
    <li>
      <Card as={Link} to={courseHref(c.summary, role, student ? c.nextLessonId : null)} interactive mark ink={INKS[index % INKS.length]} padding="" className="flex h-full flex-col">
        <div className={`flex min-h-[7rem] flex-col justify-between gap-3 p-5 text-white ${COVERS[index % COVERS.length]}`}>
          <span className="chip self-start bg-white/15 text-white">{c.summary.subject || 'مسار تعليمي'}</span>
          <h3 className="font-display text-lg font-bold leading-snug">{c.summary.title}</h3>
        </div>
        <div className="flex flex-1 flex-col p-5">
          <p className="text-xs text-ink-500">{c.summary.teacherName || 'فريق دروس'} · {c.summary.gradeLevel || 'كل المستويات'}</p>
          <p className="tabular my-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-600">
            <span className="inline-flex items-center gap-1"><Video size={14} aria-hidden="true" /> {c.videoCount} فيديو</span>
            <span className="inline-flex items-center gap-1"><Files size={14} aria-hidden="true" /> {c.fileCount} ملف</span>
            <span>{c.lessonCount} درس</span>
          </p>
          {student ? (
            <>
              <div className="mb-2 flex justify-between text-xs text-ink-600">
                <span>تقدّمك في الكورس</span><b className="tabular text-ink-900">{Math.round(done)}٪</b>
              </div>
              <ProgressBar value={done} label={`تقدّمك في ${c.summary.title}`} />
              <p className="mt-3 truncate text-xs text-ink-500">{nextLine(c)}</p>
            </>
          ) : (
            <p className="text-xs text-ink-500">{c.summary.studentCount} طالب مسجّل · {c.lessonCount ? 'المحتوى متاح للطلاب' : 'بانتظار إضافة الدروس'}</p>
          )}
          <div className="mt-auto pt-4">
            <p className="flex items-center justify-between border-t border-ink-100 pt-4 text-sm font-semibold text-brand-700">
              <span>{student ? 'افتح مساحة الدرس' : 'إدارة المحتوى والمتابعة'}</span>
              <ArrowLeft size={17} aria-hidden="true" />
            </p>
          </div>
        </div>
      </Card>
    </li>
  )
}

/** The grid of course tiles shared by the learning library and the dashboards. */
export default function CourseShelf({ courses, role }) {
  return (
    <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
      {courses.map((c, i) => <CourseTile key={c.summary.id} course={c} index={i} role={role} />)}
    </ul>
  )
}
