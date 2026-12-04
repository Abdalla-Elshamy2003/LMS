import { Plus } from 'lucide-react'
import { Section } from '../../components/ui'
import { fmtNum, GRADES } from '../../lib/format'
import CourseCard from './CourseCard'
import { YEARS_LIST_ID } from './studio.model'

const HINT = 'كل كورس بسنته وسعره ووصفه وصورته. «مخفي» بيشيله من صفحة المدرس والموقع والطلاب المشتركين بيفضلوا شايفينه؛ «حذف» بيشيله من كل حتة.'

/** Every course the teacher has, each one editable in place. */
export default function CoursesSection({ courses, setCourses, count, creating, academy, teacherSubject, onAdd, say, fail }) {
  return (
    <Section title={`الكورسات (${fmtNum(count)})`} description={HINT}>
      {courses.length === 0
        ? <p className="ghost-cell rounded-xl p-6 text-center text-sm text-ink-500">لسه مفيش كورسات للمدرس ده.</p>
        : (
          <ul className="divide-y divide-ink-200 overflow-hidden rounded-xl border border-ink-200">
            {courses.map((c, i) => (
              <CourseCard key={c.key} course={c} creating={creating} academy={academy} teacherSubject={teacherSubject}
                onChange={(next) => setCourses((list) => list.map((x, j) => (j === i ? next : x)))}
                onRemove={() => setCourses((list) => list.filter((_, j) => j !== i))}
                say={say} fail={fail} />
            ))}
          </ul>
        )}
      <button type="button" className="btn-soft mt-4" onClick={onAdd}><Plus size={16} aria-hidden="true" />إضافة كورس</button>
      <datalist id={YEARS_LIST_ID}>{GRADES.map((g) => <option key={g} value={g} />)}</datalist>
    </Section>
  )
}
