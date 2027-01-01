import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Lock, Pencil, Plus, Trash2, XOctagon } from 'lucide-react'
import { distinctYears, sameYear } from '../lib/schoolYears'
import api from '../lib/api'
import { apiErrorMessage } from '../lib/apiError'
import { ADMIN_ROLES } from '../lib/roles'
import { useAuth } from '../lib/auth'
import { courseHref } from '../lib/courseNavigation'
import { courseTeacherOptions } from '../lib/courseFilters'
import { useResource } from '../hooks/useResource'
import { DeleteCourseModal } from './TeacherStudio'
import { EmptyState, ErrorState, Skeleton } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import StudentCatalog from '../features/student-catalog/StudentCatalog'
import { Paged } from '../features/_shared'
import CourseCard from '../features/learning/courses/CourseCard'
import CourseFilters from '../features/learning/courses/CourseFilters'
import EditCourseModal from '../features/learning/courses/EditCourseModal'
import NewCourseModal from '../features/learning/courses/NewCourseModal'
import { usePlatformSubscription } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import { COURSE_LOCK_NOTE, courseActionsLocked, lockCourseActions } from '../features/platform-subscriptions/subscription'
import SubscriptionAccessBanner from '../features/platform-subscriptions/components/SubscriptionAccessBanner'
import { COURSE_CLOSURE_CAPABILITIES } from '../features/platform-subscriptions/courseClosure'
import CloseCourseModal from '../features/platform-subscriptions/components/CloseCourseModal'

const CAN_MANAGE = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER']
// Editing, hiding and deleting a course is the teacher's (and head office's), not their assistants'.
const CAN_EDIT = [...ADMIN_ROLES, 'TEACHER', 'CONTENT_MANAGER']
const NO_FILTERS = { query: '', year: '', subject: '', teacherId: '' }

function CourseGridSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="جارٍ التحميل">
      {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-60 w-full" />)}
    </div>
  )
}

export default function Courses() {
  const { user } = useAuth()
  // A student's page is their own: their courses, what waits for payment, and what's offered for their year.
  if (user.role === 'STUDENT') return <StudentCatalog />
  return <CourseList user={user} />
}

function CourseList({ user }) {
  const navigate = useNavigate()
  const isParent = user.role === 'PARENT'
  const canManage = CAN_MANAGE.includes(user.role)
  const canEdit = CAN_EDIT.includes(user.role)
  const coursesRes = useResource('/courses')
  const { data: teachers } = useResource(canManage ? '/users/by-role/TEACHER' : null, { initial: [] })
  const [childrenCourseIds, setChildrenCourseIds] = useState(null)
  const [childrenError, setChildrenError] = useState(false)
  const [filters, setFilters] = useState(NO_FILTERS)
  const [showNew, setShowNew] = useState(false)
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [closing, setClosing] = useState(null)
  const [flash, setFlash] = useState({ ok: '', error: '' })
  const load = coursesRes.reload
  // Designs 18-20: the teacher's platform subscription. Unavailable today (no endpoint), so `locked` is false for
  // everyone, including legacy owners; it becomes true only for an explicit GRACE / EXPIRED / SUSPENDED status
  // from the server, and even then the lock is a display state: the server enforces it.
  const { subscription } = usePlatformSubscription()
  const locked = user.role === 'TEACHER' && courseActionsLocked(subscription)

  // A parent sees only the courses their children are enrolled in.
  const loadChildren = () => {
    setChildrenError(false)
    return api.get('/dashboard/parent').then(async (r) => {
      const children = r.data.children || []
      const details = await Promise.all(children.map((c) => api.get(`/students/${c.id}`)))
      setChildrenCourseIds(new Set(details.flatMap((d) => d.data.enrollments.map((e) => e.courseId))))
    }).catch(() => setChildrenError(true))
  }
  useEffect(() => { if (isParent) loadChildren() }, [isParent])

  const courses = coursesRes.data
  const hero = (
    <PageHero actions={canManage && (
      <button type="button" onClick={() => setShowNew(true)} disabled={locked} title={locked ? COURSE_LOCK_NOTE : undefined} className="btn-primary">
        {locked ? <Lock size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />} كورس جديد
      </button>
    )} />
  )
  if (coursesRes.error && !courses) return <>{hero}<div className="card"><ErrorState message={coursesRes.error} onRetry={load} /></div></>
  if (isParent && childrenError) return <>{hero}<div className="card"><ErrorState onRetry={loadChildren} /></div></>
  if (!courses || (isParent && !childrenCourseIds)) return <>{hero}<CourseGridSkeleton /></>

  // Head office changes a teacher's course through its own endpoints (and edits it on the teacher's page); the teacher,
  // or head office in its own school, through the course's.
  const viaAdmin = (c) => ADMIN_ROLES.includes(user.role) && c.academyId
  const courseUrl = (c) => viaAdmin(c) ? `/admin/courses/${c.id}` : `/courses/${c.id}`
  const setVisible = async (c, visible) => {
    try {
      await api.put(courseUrl(c), { status: visible ? 'ACTIVE' : 'HIDDEN' })
      await load(); setFlash({ ok: visible ? `${c.title} بقى ظاهر في الموقع` : `${c.title} اتخفى من الموقع`, error: '' })
    } catch (e) { setFlash({ ok: '', error: apiErrorMessage(e, 'تعذّر تغيير ظهور الكورس') }) }
  }
  const courseActions = (c) => lockCourseActions([
    { label: 'تعديل', icon: Pencil, onClick: () => viaAdmin(c) ? navigate(`/app/control/teachers/${c.academyId}`) : setEditing(c) },
    c.status === 'ACTIVE'
      ? { label: 'إخفاء من الموقع', icon: EyeOff, onClick: () => setVisible(c, false) }
      : { label: 'إظهار في الموقع', icon: Eye, onClick: () => setVisible(c, true) },
    { label: 'حذف', icon: Trash2, danger: true, onClick: () => setRemoving(c) },
    // «إغلاق الكورس» (design 20): a teacher's own course only, and only once the server can close one.
    { label: 'إغلاق الكورس', icon: XOctagon, danger: true, hidden: !COURSE_CLOSURE_CAPABILITIES.canClose || user.role !== 'TEACHER', onClick: () => setClosing(c) },
  ], locked)

  const scoped = isParent ? courses.filter((c) => childrenCourseIds.has(c.id)) : user.role === 'TEACHER' ? courses.filter(c => c.teacherId === user.id) : courses
  const subjects = [...new Set(scoped.map((c) => c.subject).filter(Boolean))]
  const years = distinctYears(scoped.map((c) => c.grade))
  const needle = filters.query.trim().toLowerCase()
  const filtered = scoped.filter((c) => (!filters.subject || c.subject === filters.subject) && (!filters.teacherId || String(c.teacherId) === filters.teacherId)
    && (!filters.year || sameYear(c.grade, filters.year)) && (!needle || `${c.title} ${c.subject || ''}`.toLowerCase().includes(needle)))
  const filtering = filtered.length < scoped.length

  return (
    <div className="space-y-5">
      {hero}
      {/* Designs 18 and 19: renders nothing unless the server sent a restricted subscription status. */}
      {user.role === 'TEACHER' && <SubscriptionAccessBanner subscription={subscription} />}
      <CourseFilters filters={filters} onChange={setFilters} years={years} subjects={subjects} count={filtered.length}
        teachers={courseTeacherOptions(scoped, teachers)} showTeachers={user.role !== 'TEACHER'} />
      {flash.error && <p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm font-semibold text-rose-700">{flash.error}</p>}
      {flash.ok && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">{flash.ok}</p>}

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState topic={filtering ? 'search' : 'courses'} title="لا توجد كورسات"
            action={filtering ? <button type="button" className="btn-soft" onClick={() => setFilters(NO_FILTERS)}>إلغاء التصفية</button> : undefined} />
        </div>
      ) : (
        <Paged items={filtered} noun="كورس" resetKey={JSON.stringify(filters)}>
          {(rows) => (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((c, i) => <CourseCard key={c.id} course={c} index={i} href={courseHref(c, user.role)} actions={canEdit ? courseActions(c) : null} />)}
            </ul>
          )}
        </Paged>
      )}

      <NewCourseModal open={showNew} onClose={() => setShowNew(false)} teachers={teachers}
        onSaved={(warning) => { setShowNew(false); load(); setFlash(warning ? { ok: '', error: warning } : { ok: 'اتضاف الكورس', error: '' }) }} />
      <EditCourseModal course={editing} onClose={() => setEditing(null)}
        onSaved={async (title) => { setEditing(null); await load(); setFlash({ ok: `اتحفظ كورس ${title}`, error: '' }) }} />
      <CloseCourseModal course={closing} onClose={() => setClosing(null)}
        onHideInstead={closing?.status === 'ACTIVE' ? () => { const c = closing; setClosing(null); setVisible(c, false) } : undefined} />
      <DeleteCourseModal open={!!removing} course={removing && { ...removing, students: removing.studentCount }} url={removing && courseUrl(removing)}
        onClose={() => setRemoving(null)} fail={(e, fallback) => setFlash({ ok: '', error: apiErrorMessage(e, fallback) })}
        onDeleted={async () => { const title = removing.title; setRemoving(null); await load(); setFlash({ ok: `اتحذف كورس ${title}`, error: '' }) }} />
    </div>
  )
}
