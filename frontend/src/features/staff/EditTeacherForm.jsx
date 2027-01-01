import { Pencil } from 'lucide-react'
import api from '../../lib/api'
import { Modal } from '../../components/ui'
import WeeklySchedulePicker, { parseSchedule, scheduleText } from '../../components/WeeklySchedulePicker'
import { Notice, PendingButton } from '../_shared'
import TeacherFields from './TeacherFields'
import { formOf, hasRealEmail } from './teacherRules'
import { useTeacherForm } from './useTeacherForm'

/** Editing a teacher's account details. Calls `onSaved(user)` with the saved account. */
export default function EditTeacherForm({ teacher, onClose, onSaved }) {
  const picked = parseSchedule(teacher.schedule)
  // A schedule somebody typed by hand can't be shown in the picker, so it stays until another one is picked.
  const typed = teacher.schedule && scheduleText(picked) !== teacher.schedule ? teacher.schedule : ''
  const withEmail = hasRealEmail(teacher)
  const send = ({ email, ...values }, when) => {
    const schedule = scheduleText(when)
    return api.put(`/users/${teacher.id}`, { ...values, ...(email.trim() ? { email } : {}), schedule: typed && !schedule ? typed : schedule })
  }
  const form = useTeacherForm({ initial: () => formOf(teacher), initialSchedule: () => (typed ? parseSchedule('') : picked), needEmail: withEmail, send, onSaved })
  return (
    <Modal open onClose={onClose} title="تعديل بيانات المدرس" description={teacher.fullName} icon={Pencil} wide
      footer={(
        <>
          <PendingButton form="edit-teacher-form" pending={form.pending}>حفظ التعديلات</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="edit-teacher-form" ref={form.formRef} noValidate className="space-y-4" onSubmit={form.submit}>
        <TeacherFields form={form} emailRequired={withEmail}
          emailHint={withEmail ? 'لو غيّرته، المدرس هيدخل بالبريد الجديد' : 'بيدخل باسم المستخدم. ضيف بريد عشان يقدر يرجّع كلمة المرور بنفسه.'}>
          <WeeklySchedulePicker value={form.when} onChange={form.setWhen} label="المواعيد" />
          {typed && <p className="field-hint">المواعيد الحالية: {typed}. هتفضل زي ما هي لحد ما تختار مواعيد جديدة.</p>}
          <Notice tone="danger">{form.problems.schedule}</Notice>
        </TeacherFields>
        <Notice tone="danger">{form.error}</Notice>
      </form>
    </Modal>
  )
}
