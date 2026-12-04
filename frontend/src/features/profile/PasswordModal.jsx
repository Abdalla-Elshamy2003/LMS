import { useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { Field, Modal, Spinner } from '../../components/ui'

const EMPTY = { currentPassword: '', newPassword: '', confirm: '' }
/** Same rule the server enforces: at least 10 characters with a letter and a digit. */
const strongEnough = (pw) => pw.length >= 10 && /[\p{L}]/u.test(pw) && /\d/.test(pw)

export default function PasswordModal({ onClose }) {
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const save = async (e) => {
    e.preventDefault()
    if (form.newPassword !== form.confirm) return setError('تأكيد كلمة المرور غير مطابق')
    setSaving(true); setError('')
    try {
      await api.put('/users/me/password', { currentPassword: form.currentPassword, newPassword: form.newPassword })
      setDone(true)
    } catch (err) { setError(apiErrorMessage(err, 'تعذّر تغيير كلمة المرور')) } finally { setSaving(false) }
  }

  if (done) {
    return (
      <Modal open onClose={onClose} title="تغيير كلمة المرور" icon={LockKeyhole} tone="grape"
        footer={<button type="button" className="btn-ghost" onClick={onClose}>إغلاق</button>}>
        <p role="status" className="rounded-2xl bg-emerald-50 p-5 text-center font-bold text-emerald-800">تم تغيير كلمة المرور بنجاح</p>
      </Modal>
    )
  }

  return (
    <Modal open onClose={onClose} title="تغيير كلمة المرور" icon={LockKeyhole} tone="grape"
      footer={(
        <>
          <button type="submit" form="password-form" className="btn-primary" disabled={saving || !strongEnough(form.newPassword)}>
            {saving ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <LockKeyhole size={16} aria-hidden="true" />}تحديث
          </button>
          <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
        </>
      )}>
      <form id="password-form" onSubmit={save} className="space-y-4">
        <Field label="كلمة المرور الحالية">{(p) => <input {...p} type="password" autoComplete="current-password" className="input" value={form.currentPassword} onChange={set('currentPassword')} />}</Field>
        <Field label="كلمة المرور الجديدة" hint="١٠ أحرف على الأقل، فيها حرف ورقم.">{(p) => <input {...p} type="password" autoComplete="new-password" minLength={10} maxLength={72} className="input" value={form.newPassword} onChange={set('newPassword')} />}</Field>
        <Field label="تأكيد كلمة المرور">{(p) => <input {...p} type="password" autoComplete="new-password" className="input" value={form.confirm} onChange={set('confirm')} />}</Field>
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}
      </form>
    </Modal>
  )
}
