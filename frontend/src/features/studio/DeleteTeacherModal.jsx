import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { Field, Modal } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import { Notice, PendingButton } from '../_shared'
import { useLocalAction } from '../control/useFlash'
import { leaveWorkspace } from './workspace'

/** Deleting a teacher: the name has to be typed back, since it closes every course and sign-in they have. */
export default function DeleteTeacherModal({ open, teacher, onClose, onDeleted }) {
  const [typed, setTyped] = useState('')
  const remove = useLocalAction(() => api.delete(`/admin/teachers/${teacher.academyId}`), {
    fallback: 'تعذّر حذف المدرس',
    // The admin may be "inside" this teacher's space; that space is gone now.
    onSuccess: () => { leaveWorkspace(teacher.academyId); onDeleted(`اتحذف ${teacher.name}`) },
  })
  useEffect(() => { if (open) { setTyped(''); remove.clearError() } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const matches = typed.trim() !== '' && typed.trim() === (teacher?.name || '').trim()
  // The teacher page passes its course cards; the control center's row passes a plain count.
  const courseCount = Array.isArray(teacher?.courses) ? teacher.courses.filter((c) => c.id !== undefined).length : (teacher?.courses ?? 0)

  return (
    <Modal open={open} onClose={onClose} title={`حذف ${teacher?.name || 'المدرس'}؟`} icon={Trash2} tone="danger"
      footer={(
        <>
          <PendingButton type="button" pending={remove.pending} disabled={!matches} icon={Trash2} onClick={() => remove.run()} className="btn-danger">احذف المدرس</PendingButton>
          <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
        </>
      )}>
      <div className="space-y-4 text-sm leading-7 text-ink-700">
        <p>هيختفي من الموقع ولوحة التحكم وقوايم طلابه، ومش هيقدر يدخل هو ولا مساعدينه، وكل كورساته هتتقفل{courseCount ? ` (${fmtNum(courseCount)} كورس)` : ''}.</p>
        {teacher?.students > 0 && <Notice tone="danger">عنده {fmtNum(teacher.students)} طالب هيفقدوا الوصول لكورساته.</Notice>}
        <Field label={<>للتأكيد اكتب اسم المدرس: <b className="text-ink-900">{teacher?.name}</b></>}>
          {(p) => <input {...p} className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />}
        </Field>
        <Notice tone="danger">{remove.error}</Notice>
      </div>
    </Modal>
  )
}
