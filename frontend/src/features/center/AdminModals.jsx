import { useCallback, useState } from 'react'
import { KeyRound, UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, SubmitButton } from './centerUi'

const PASSWORD_RULE = '١٠ حروف على الأقل، فيها حروف وأرقام'

export function NewAdminModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ fullName: '', username: '', password: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = useAction(useCallback((body) => api.post('/admin/admins', body), []), { onSuccess: onSaved })
  const submit = (e) => { e.preventDefault(); save.run(form) }
  return (
    <Modal open onClose={onClose} title="أدمن جديد" icon={UserPlus}
      footer={<SubmitButton form="new-admin-form" pending={save.pending} className="w-full sm:w-auto">إضافة</SubmitButton>}>
      <form id="new-admin-form" onSubmit={submit} className="space-y-4">
        <Field label="الاسم" required>{(p) => <input {...p} className="input" value={form.fullName} onChange={set('fullName')} />}</Field>
        <Field label="اسم المستخدم" required>{(p) => <input {...p} dir="ltr" autoComplete="off" className="input" value={form.username} onChange={set('username')} placeholder="ahmed.admin" />}</Field>
        <Field label="كلمة المرور" required hint={PASSWORD_RULE}>
          {(p) => <input {...p} dir="ltr" type="password" autoComplete="new-password" className="input" value={form.password} onChange={set('password')} />}
        </Field>
        <p className="text-sm leading-6 text-ink-600">الأدمن الجديد بيبقى ليه نفس صلاحياتك كاملة، ويقدر يضيف أدمنز تانيين.</p>
        {save.error && <Notice tone="danger">{save.error}</Notice>}
      </form>
    </Modal>
  )
}

export function PasswordModal({ admin, onClose, onSaved }) {
  const [password, setPassword] = useState('')
  const save = useAction(useCallback((value) => api.put(`/admin/admins/${admin.id}/password`, { password: value }), [admin.id]), { onSuccess: onSaved })
  const submit = (e) => { e.preventDefault(); save.run(password) }
  return (
    <Modal open onClose={onClose} title={`كلمة مرور جديدة لـ ${admin.fullName}`} icon={KeyRound}
      footer={<SubmitButton form="admin-password-form" pending={save.pending} className="w-full sm:w-auto">حفظ</SubmitButton>}>
      <form id="admin-password-form" onSubmit={submit} className="space-y-4">
        <Field label="كلمة المرور الجديدة" required hint={PASSWORD_RULE}>
          {(p) => <input {...p} dir="ltr" type="password" autoComplete="new-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </Field>
        {save.error && <Notice tone="danger">{save.error}</Notice>}
      </form>
    </Modal>
  )
}
