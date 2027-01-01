import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import StudentFields from './StudentFields'
import { BLANK_STUDENT, studentBody, studentErrors } from './studentForm'

const createStudent = (body) => api.post('/students', body)

/** The "new student" dialog. Calls `onSaved` once the student exists. */
export default function NewStudentForm({ open, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK_STUDENT)
  const [touched, setTouched] = useState(false)
  const save = useAction(createStudent, { onSuccess: () => { setForm(BLANK_STUDENT); setTouched(false); onSaved() } })
  const errors = touched ? studentErrors(form) : {}
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (!Object.keys(studentErrors(form)).length) save.run(studentBody(form))
  }

  return (
    <Modal open={open} onClose={onClose} title="إضافة طالب جديد" icon={UserPlus}
      footer={(
        <>
          <PendingButton form="new-student-form" pending={save.pending}>حفظ الطالب</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="new-student-form" className="space-y-4" noValidate onSubmit={submit}>
        <StudentFields form={form} errors={errors} set={set} />
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
