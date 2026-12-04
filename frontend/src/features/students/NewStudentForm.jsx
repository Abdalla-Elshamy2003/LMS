import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'

const BLANK = { fullName: '', grade: 'الصف الثالث الثانوي', gradeLevel: 'ثانوي', phone: '', school: '' }
const createStudent = (form) => api.post('/students', form)

/** The "new student" dialog. Calls `onSaved` once the student exists. */
export default function NewStudentForm({ open, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK)
  const save = useAction(createStudent, { onSuccess: () => { setForm(BLANK); onSaved() } })
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) })

  return (
    <Modal open={open} onClose={onClose} title="إضافة طالب جديد" icon={UserPlus}
      footer={(
        <>
          <PendingButton form="new-student-form" pending={save.pending} disabled={!form.fullName}>حفظ الطالب</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="new-student-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.run(form) }}>
        <Field label="الاسم الكامل" required>
          {(p) => <input {...p} {...bind('fullName')} className="input" placeholder="مثال: أحمد محمد" autoComplete="off" />}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="المرحلة">{(p) => <input {...p} {...bind('gradeLevel')} className="input" />}</Field>
          <Field label="الصف">{(p) => <input {...p} {...bind('grade')} className="input" />}</Field>
          <Field label="الهاتف">
            {(p) => <input {...p} {...bind('phone')} className="input text-start" type="tel" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" autoComplete="off" />}
          </Field>
          <Field label="المدرسة">{(p) => <input {...p} {...bind('school')} className="input" />}</Field>
        </div>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
