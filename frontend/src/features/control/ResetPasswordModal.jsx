import { useEffect, useState } from 'react'
import { KeyRound } from 'lucide-react'
import api from '../../lib/api'
import { Field, Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import { PASSWORD_RULE } from './control.config'
import { useLocalAction } from './useFlash'

/** Sets a new password for a student's single account; it signs them out everywhere. */
export default function ResetPasswordModal({ student, onClose, onSaved }) {
  const [password, setPassword] = useState('')
  const save = useLocalAction(() => api.put(`/admin/students/${student.userId}/password`, { password }), {
    fallback: 'تعذّر تغيير كلمة المرور', onSuccess: () => onSaved(`اتغيرت كلمة مرور ${student.fullName} — وخرج من كل الأجهزة`),
  })
  useEffect(() => { setPassword(''); save.clearError() }, [student]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal open={!!student} onClose={onClose} title={`كلمة مرور جديدة لـ ${student?.fullName || ''}`} icon={KeyRound}
      footer={<PendingButton form="student-password-form" pending={save.pending} className="btn-primary">حفظ</PendingButton>}>
      <form id="student-password-form" onSubmit={(e) => { e.preventDefault(); save.run() }} className="space-y-4">
        <Field label="كلمة المرور الجديدة" hint={`دي كلمة مرور حسابه الواحد اللي بيدخل بيه عند كل مدرسينه. ${PASSWORD_RULE}.`}>
          {(p) => <input {...p} dir="ltr" type="password" className="input" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
