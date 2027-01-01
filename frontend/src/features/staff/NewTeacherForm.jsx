import { UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { Field, Modal } from '../../components/ui'
import WeeklySchedulePicker, { emptySchedule, scheduleText } from '../../components/WeeklySchedulePicker'
import { Notice, PendingButton } from '../_shared'
import TeacherFields from './TeacherFields'
import { BLANK } from './teacherRules'
import { useTeacherForm } from './useTeacherForm'

const create = (values, when) => api.post('/users', { ...values, role: 'TEACHER', schedule: scheduleText(when) })

/** The "new teacher" dialog: account, subjects and weekly schedule. Calls `onSaved(user)` once the account exists. */
export default function NewTeacherForm({ onClose, onSaved }) {
  const form = useTeacherForm({ initial: BLANK, initialSchedule: emptySchedule, needPassword: true, send: create, onSaved })
  return (
    <Modal open onClose={onClose} title="إضافة مدرس جديد" icon={UserPlus} wide
      footer={(
        <>
          <PendingButton form="new-teacher-form" pending={form.pending}>حفظ المدرس</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="new-teacher-form" ref={form.formRef} noValidate className="space-y-4" onSubmit={form.submit}>
        <TeacherFields form={form} emailHint="هيدخل بيه على حسابه">
          <Field label="كلمة المرور" required hint="10 أحرف على الأقل، حروف وأرقام" error={form.problems.password}>
            {(p) => <input {...p} {...form.bind('password')} className="input" type="password" maxLength={72} autoComplete="new-password" />}
          </Field>
          <WeeklySchedulePicker value={form.when} onChange={form.setWhen} label="المواعيد (اختياري)" />
          <Notice tone="danger">{form.problems.schedule}</Notice>
        </TeacherFields>
        <Notice tone="danger">{form.error}</Notice>
      </form>
    </Modal>
  )
}
