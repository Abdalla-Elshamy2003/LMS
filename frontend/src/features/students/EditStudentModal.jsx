import { useState } from 'react'
import { Pencil } from 'lucide-react'
import api from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { STUDENT_STATUS } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import StudentFields from './StudentFields'
import { SEES_NATIONAL_ID, studentBody, studentErrors, studentForm } from './studentForm'

/** Correct a student's record. The national ID is for the office only, and the staff notes never reach the student or their parents. */
export default function EditStudentModal({ detail, onClose, onSaved }) {
  const seesNationalId = SEES_NATIONAL_ID.includes(useAuth().user?.role)
  const [form, setForm] = useState(() => studentForm(detail))
  const save = useAction((body) => api.put(`/students/${detail.summary.id}`, body), { onSuccess: onSaved })
  const errors = studentErrors(form)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (e) => { e.preventDefault(); if (!Object.keys(errors).length) save.run(studentBody(form, seesNationalId)) }

  return (
    <Modal open onClose={onClose} title="تعديل بيانات الطالب" icon={Pencil}
      footer={(
        <>
          <PendingButton form="edit-student-form" pending={save.pending}>حفظ التعديل</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="edit-student-form" className="space-y-4" noValidate onSubmit={submit}>
        <StudentFields form={form} errors={errors} set={set} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="حالة الطالب">
            {(p) => (
              <select {...p} className="input" value={form.status} onChange={set('status')}>
                {Object.entries(STUDENT_STATUS).map(([key, v]) => <option key={key} value={key}>{v.label}</option>)}
              </select>
            )}
          </Field>
          <Field label="النوع">
            {(p) => (
              <select {...p} className="input" value={form.gender} onChange={set('gender')}>
                <option value="">مش محدد</option><option value="MALE">ولد</option><option value="FEMALE">بنت</option>
              </select>
            )}
          </Field>
          <Field label="تاريخ الميلاد">{(p) => <input {...p} type="date" className="input" value={form.birthDate} onChange={set('birthDate')} />}</Field>
          {seesNationalId && <Field label="الرقم القومي" error={errors.nationalId} hint="للإدارة بس.">
            {(p) => <input {...p} className="input text-start" dir="ltr" inputMode="numeric" maxLength={14} value={form.nationalId} onChange={set('nationalId')} autoComplete="off" />}
          </Field>}
        </div>
        <Field label="ملاحظات الفريق" hint="مش بتظهر للطالب ولا لولي الأمر.">
          {(p) => <textarea {...p} rows={3} maxLength={2000} className="input resize-y" value={form.notes} onChange={set('notes')} />}
        </Field>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
