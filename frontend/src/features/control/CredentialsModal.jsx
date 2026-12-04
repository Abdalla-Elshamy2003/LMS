import { useEffect, useState } from 'react'
import { KeyRound } from 'lucide-react'
import api from '../../lib/api'
import { Field, Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import { PASSWORD_RULE } from './control.config'
import { useLocalAction } from './useFlash'

/** Changes how a teacher signs in (username and, optionally, a new password). */
export default function CredentialsModal({ teacher, onClose, onSaved }) {
  const [form, setForm] = useState({ username: '', password: '' })
  const save = useLocalAction(() => api.put(`/academies/${teacher.academyId}/credentials`, form), {
    fallback: 'تعذّر حفظ بيانات الدخول', onSuccess: () => onSaved(`اتحدّثت بيانات دخول ${teacher.name}`),
  })
  useEffect(() => { if (teacher) { setForm({ username: teacher.username || '', password: '' }); save.clearError() } }, [teacher]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  return (
    <Modal open={!!teacher} onClose={onClose} title={`بيانات دخول ${teacher?.name || ''}`} icon={KeyRound}
      footer={<PendingButton form="teacher-credentials-form" pending={save.pending} className="btn-primary">حفظ</PendingButton>}>
      <form id="teacher-credentials-form" onSubmit={(e) => { e.preventDefault(); save.run() }} className="space-y-4">
        <Field label="اسم المستخدم">
          {(p) => <input {...p} dir="ltr" className="input" autoComplete="off" value={form.username} onChange={set('username')} />}
        </Field>
        <Field label="كلمة مرور جديدة" hint={PASSWORD_RULE}>
          {(p) => <input {...p} dir="ltr" type="password" className="input" autoComplete="new-password" value={form.password} onChange={set('password')} />}
        </Field>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
