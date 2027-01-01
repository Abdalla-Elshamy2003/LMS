import { useState } from 'react'
import { Eye, EyeOff, Pencil, PlayCircle, Plus, Save, Trash2 } from 'lucide-react'
import ActionMenu from '../../components/ActionMenu'
import api from '../../lib/api'
import { fmtMoney, fmtNum } from '../../lib/format'
import { Ltr, PendingButton } from '../_shared'
import Thumb from '../control/Thumb'
import VisibilityTag from '../control/VisibilityTag'
import { useFlashAction } from '../control/useFlash'
import CourseFields from './CourseFields'
import DeleteCourseModal from './DeleteCourseModal'
import { asCourse, courseProblem, coursePayload, finalPrice } from './studio.model'
import { enterWorkspace } from './workspace'

const same = (a, b) => JSON.stringify(coursePayload(a)) === JSON.stringify(coursePayload(b))

/**
 * One course. While the teacher is being made it is just part of the form; afterwards each course saves, hides or
 * deletes on its own.
 */
export default function CourseCard({ course, creating, academy, teacherSubject, onChange, onRemove, say, fail }) {
  const saved = !!course.id
  const [open, setOpen] = useState(!saved)
  const [draft, setDraft] = useState(course)
  const [confirm, setConfirm] = useState(false)
  const value = creating ? course : draft
  const patch = (changes) => { const next = { ...value, ...changes }; if (creating) onChange(next); else setDraft(next) }
  const setField = (k, v) => patch({ [k]: v })
  const edit = (k) => (e) => setField(k, e.target.value)
  const dirty = !creating && !same(draft, course)

  const save = useFlashAction(() => (saved
    ? api.put(`/admin/courses/${course.id}`, coursePayload(draft))
    : api.post(`/admin/teachers/${academy.academyId}/courses`, coursePayload(draft))), {
    fail, fallback: 'تعذّر حفظ الكورس',
    onSuccess: (data) => { onChange(asCourse(data)); setDraft(asCourse(data)); setOpen(false); say(saved ? `اتحفظ كورس ${data.title}` : `اتضاف كورس ${data.title}`) },
  })
  const submit = () => { const problem = courseProblem(draft); return problem ? fail(null, problem) : save.run() }

  const toggle = useFlashAction((status) => api.put(`/admin/courses/${course.id}`, { status }), {
    fail, fallback: 'تعذّر تغيير ظهور الكورس',
    // Showing or hiding saves only that: what is being typed in the card stays as it is.
    onSuccess: (data, status) => { onChange(asCourse(data)); setDraft((d) => ({ ...d, status: data.status })); say(status === 'ACTIVE' ? `${course.title} بقى ظاهر` : `${course.title} اتخفى`) },
  })

  // A saved course shows what the site shows now; its visibility changes from the menu, not the edit form.
  const visible = (saved ? course : value).status === 'ACTIVE'
  const nextStatus = visible ? 'HIDDEN' : 'ACTIVE'
  const menu = [
    { label: open ? 'قفل التعديل' : 'تعديل', icon: Pencil, onClick: () => setOpen((o) => !o) },
    { label: visible ? 'إخفاء من الموقع' : 'إظهار في الموقع', icon: visible ? EyeOff : Eye, disabled: toggle.pending,
      onClick: saved ? () => toggle.run(nextStatus) : () => setField('status', nextStatus) },
    // Lessons and videos are built in the teacher's own workspace; head office steps into it for this course.
    { label: 'الدروس والفيديوهات', icon: PlayCircle, hidden: !saved, onClick: () => enterWorkspace(academy, `/app/courses/${course.id}`) },
    { label: saved ? 'حذف' : 'شيل من القايمة', icon: Trash2, danger: true, onClick: saved ? () => setConfirm(true) : onRemove },
  ]

  return (
    <li>
      <div className="flex flex-wrap items-center gap-3 p-3">
        <Thumb src={value.coverUrl} shape="wide" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink-900">{value.title || 'كورس جديد'}</p>
          <p className="text-xs text-ink-500">
            {value.grade || 'كل السنين'} · {value.free ? 'مجاني' : value.price === '' ? 'من غير سعر لسه' : <Ltr>{fmtMoney(finalPrice(value))}</Ltr>}
            {saved && ` · ${fmtNum(course.students)} طالب`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <VisibilityTag visible={visible} long />
          <ActionMenu label={`خيارات ${value.title || 'الكورس'}`} items={menu} />
        </div>
      </div>

      {open && (
        <div className="grid gap-4 border-t border-ink-100 bg-ink-50/50 p-4 sm:grid-cols-2">
          <CourseFields value={value} edit={edit} setField={setField} setPrice={patch} teacherSubject={teacherSubject} />
          {!creating && (
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              {saved && <button type="button" className="btn-ghost" onClick={() => { setDraft(course); setOpen(false) }}>إلغاء</button>}
              <PendingButton type="button" pending={save.pending} disabled={saved && !dirty} icon={saved ? Save : Plus} onClick={submit} className="btn-soft">
                {saved ? 'حفظ الكورس' : 'إضافة الكورس'}
              </PendingButton>
            </div>
          )}
        </div>
      )}
      {saved && <DeleteCourseModal open={confirm} course={course} onClose={() => setConfirm(false)} fail={fail}
        onDeleted={() => { setConfirm(false); onRemove(); say(`اتحذف كورس ${course.title}`) }} />}
    </li>
  )
}
