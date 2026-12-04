import { useState } from 'react'
import { Field } from '../../components/ui'
import { PendingButton } from '../_shared'

/** Sets a new password for one assistant. Opens above the table when the row action is chosen. */
export default function ResetPasswordForm({ assistant, pending, onSave, onCancel }) {
  const [password, setPassword] = useState('')
  const submit = (e) => { e.preventDefault(); onSave(assistant, password) }
  return (
    <form onSubmit={submit} className="card flex flex-wrap items-end gap-3 p-4">
      <Field label={`كلمة المرور الجديدة لـ ${assistant.fullName}`} required className="min-w-[220px] flex-1 sm:max-w-sm">
        {(p) => <input {...p} autoFocus type="password" dir="ltr" autoComplete="new-password" className="input text-end" value={password} onChange={(e) => setPassword(e.target.value)} />}
      </Field>
      <PendingButton pending={pending}>حفظ</PendingButton>
      <button type="button" onClick={onCancel} className="btn-ghost">إلغاء</button>
    </form>
  )
}
