import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import WeeklySchedulePicker, { emptySchedule, scheduleProblem, scheduleText } from '../../components/WeeklySchedulePicker'
import { Notice, PendingButton } from '../_shared'

const BLANK = { fullName: '', email: '', phone: '', password: '', role: 'TEACHER', title: '', subjects: '', schedule: '', bio: '', photoUrl: '' }
const createTeacher = (body) => api.post('/users', body)

/** The "new teacher" dialog: account, subjects and weekly schedule. Calls `onSaved` once the account exists. */
export default function NewTeacherForm({ open, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK)
  const [when, setWhen] = useState(emptySchedule)
  const [problem, setProblem] = useState('')
  const save = useAction(createTeacher, { onSuccess: () => { setForm(BLANK); setWhen(emptySchedule()); onSaved() } })
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })) })

  const submit = (e) => {
    e.preventDefault()
    const invalid = scheduleProblem(when)
    setProblem(invalid)
    if (!invalid) save.run({ ...form, schedule: scheduleText(when) })
  }

  return (
    <Modal open={open} onClose={onClose} title="إضافة مدرس جديد" icon={UserPlus} wide
      footer={(
        <>
          <PendingButton form="new-teacher-form" pending={save.pending} disabled={!form.fullName || !form.email}>حفظ المدرس</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="new-teacher-form" className="space-y-4" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الاسم الكامل" required>{(p) => <input {...p} {...bind('fullName')} className="input" placeholder="أ. محمد أحمد" autoComplete="off" />}</Field>
          <Field label="اللقب">{(p) => <input {...p} {...bind('title')} className="input" placeholder="خبير الرياضيات" />}</Field>
          <Field label="البريد الإلكتروني" required>
            {(p) => <input {...p} {...bind('email')} className="input text-start" type="email" dir="ltr" placeholder="teacher@example.com" autoComplete="off" />}
          </Field>
          <Field label="الهاتف">
            {(p) => <input {...p} {...bind('phone')} className="input text-start" type="tel" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" autoComplete="off" />}
          </Field>
        </div>
        <Field label="المواد التي يدرّسها">{(p) => <input {...p} {...bind('subjects')} className="input" placeholder="الجبر · التفاضل" />}</Field>
        <WeeklySchedulePicker value={when} onChange={setWhen} label="المواعيد (اختياري)" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="كلمة المرور" required hint="10 أحرف على الأقل، حروف وأرقام">
            {(p) => <input {...p} {...bind('password')} className="input" type="password" minLength={10} maxLength={72} autoComplete="new-password" />}
          </Field>
          <Field label="رابط الصورة (اختياري)">
            {(p) => <input {...p} {...bind('photoUrl')} className="input text-start" type="url" dir="ltr" placeholder="https://..." />}
          </Field>
        </div>
        <Field label="نبذة">{(p) => <textarea {...p} {...bind('bio')} className="input" rows={2} placeholder="خبرة ونبذة عن المدرس" />}</Field>
        <Notice tone="danger">{problem || save.error}</Notice>
      </form>
    </Modal>
  )
}
