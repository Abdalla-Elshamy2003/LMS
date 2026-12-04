import { Link } from 'react-router-dom'
import { ArrowRight, Plus, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ErrorState, Section, SkeletonList } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import CoursesSection from './CoursesSection'
import DeleteTeacherModal from './DeleteTeacherModal'
import StudioHeader from './StudioHeader'
import { IdentitySections, PublicPageSection } from './TeacherSections'
import { TEACHERS_LIST } from './studio.model'
import { useTeacherStudio } from './useTeacherStudio'

const SAVE_NOTE = {
  creating: 'المدرس وكورساته بيتضافوا مع بعض — لو في غلطة مفيش حاجة بتتحفظ لحد ما تصلحها.',
  editing: 'الزرار ده بيحفظ بيانات المدرس وصفحته ودخوله. كل كورس ليه زرار حفظ لوحده.',
}
const DELETE_NOTE = 'المدرس هيختفي من الموقع ومن لوحة التحكم ومن قوايم طلابه، ومش هيقدر يدخل هو ولا مساعدينه، وكل كورساته هتتقفل. المدفوعات والسجلات القديمة بتفضل محفوظة، ورابط صفحته واسم المستخدم بيبقوا متاحين لمدرس جديد.'

/** One teacher's page: add (`academyId === 'new'`) or edit. `canDelete` is decided by the route (super admin only). */
export default function TeacherStudioForm({ academyId, canDelete }) {
  const s = useTeacherStudio(academyId)
  const [deleting, setDeleting] = useState(false)
  const { creating, detail, form } = s

  if (!creating && !detail) {
    if (s.teacher.loading) return <SkeletonList rows={4} className="h-40" />
    return (
      <div className="card">
        <ErrorState message={s.teacher.error || 'تعذّر تحميل بيانات المدرس'} onRetry={s.teacher.reload} />
        <div className="flex justify-center pb-8"><Link to={TEACHERS_LIST} className="btn-soft"><ArrowRight size={16} aria-hidden="true" />رجوع لكل المدرسين</Link></div>
      </div>
    )
  }

  return (
    <>
      <form onSubmit={s.submit} noValidate className="space-y-6">
        <StudioHeader creating={creating} detail={detail} name={form.name} published={s.published} savedCourses={s.savedCourses}
          onToggle={s.togglePublished} toggling={s.publishing} />
        <Notice tone="danger">{s.flash.error}</Notice>
        <Notice tone="success">{s.flash.ok}</Notice>

        <IdentitySections form={form} set={s.setField} creating={creating} />
        <PublicPageSection form={form} set={s.setField} detail={detail} files={s.files} onPickImage={s.pickImage} />
        <CoursesSection courses={s.courses} setCourses={s.setCourses} count={creating ? s.courses.length : s.savedCourses}
          creating={creating} academy={detail} teacherSubject={form.subject} onAdd={s.addCourse} say={s.say} fail={s.fail} />

        {!creating && canDelete && (
          <Section title="حذف المدرس" className="border-rose-200">
            <p className="max-w-prose text-sm leading-7 text-ink-700">{DELETE_NOTE}</p>
            <button type="button" className="btn-danger mt-4" onClick={() => setDeleting(true)}><Trash2 size={16} aria-hidden="true" />حذف {detail.name}</button>
          </Section>
        )}

        <div className="card sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 p-3 shadow-float">
          <p className="min-w-0 flex-1 text-xs text-ink-600">{creating ? SAVE_NOTE.creating : SAVE_NOTE.editing}</p>
          <PendingButton pending={s.saving} icon={creating ? Plus : Save} className="btn-primary min-w-40">
            {creating ? 'إضافة المدرس' : 'حفظ بيانات المدرس'}
          </PendingButton>
        </div>
      </form>
      {/* Outside the form, so Enter in its confirm box never submits the teacher's details. */}
      {!creating && <DeleteTeacherModal open={deleting} teacher={{ ...detail, courses: s.courses }} onClose={() => setDeleting(false)} onDeleted={s.afterDelete} />}
    </>
  )
}
