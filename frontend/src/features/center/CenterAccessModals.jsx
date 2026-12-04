import { useCallback, useState } from 'react'
import { Building2, Copy, KeyRound } from 'lucide-react'

import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, SubmitButton } from './centerUi'

const PASSWORD_RULE = '١٠ حروف على الأقل، فيها حروف وأرقام'

/** Shown once, right after the password is set, so it can be handed to the center — it is never stored in the page. */
export function IssuedCredentials({ issued, onClose }) {
  const [copied, setCopied] = useState(false)
  const text = `بيانات دخول ${issued.name}\nالرابط: ${window.location.origin}/login\nاسم المستخدم: ${issued.username}\nكلمة المرور: ${issued.password}`
  return (
    <Notice tone="success">
      <p className="font-bold">جاهز — ابعت البيانات دي لصاحب السنتر (مش هتظهر تاني):</p>
      <pre dir="rtl" className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-white p-3 font-sans text-ink-900">{text}</pre>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn-soft" onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}>
          <Copy size={16} aria-hidden="true" /> <span aria-live="polite">{copied ? 'اتنسخ' : 'نسخ'}</span>
        </button>
        <button type="button" className="btn-ghost" onClick={onClose}>تمام</button>
      </div>
    </Notice>
  )
}

export function NewCenterModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', username: '', password: '', phone: '', address: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = useAction(useCallback((body) => api.post('/admin/centers', body), []), { onSuccess: (row, body) => onSaved(row, body.password) })
  const submit = (e) => { e.preventDefault(); save.run(form) }
  return (
    <Modal open onClose={onClose} title="سنتر جديد" icon={Building2}
      footer={<SubmitButton form="new-center-form" pending={save.pending} className="w-full sm:w-auto">افتح السنتر</SubmitButton>}>
      <form id="new-center-form" onSubmit={submit} className="space-y-4">
        <Field label="اسم السنتر" required>{(p) => <input {...p} className="input" value={form.name} onChange={set('name')} placeholder="سنتر النور التعليمي" />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="التليفون">{(p) => <input {...p} dir="ltr" type="tel" inputMode="tel" className="input" value={form.phone} onChange={set('phone')} />}</Field>
          <Field label="العنوان">{(p) => <input {...p} className="input" value={form.address} onChange={set('address')} />}</Field>
        </div>
        <Field label="اسم المستخدم" required>{(p) => <input {...p} dir="ltr" autoComplete="off" className="input" value={form.username} onChange={set('username')} placeholder="nour.center" />}</Field>
        <Field label="كلمة المرور" required hint={PASSWORD_RULE}>
          {(p) => <input {...p} dir="ltr" type="text" autoComplete="new-password" className="input" value={form.password} onChange={set('password')} />}
        </Field>
        {save.error && <Notice tone="danger">{save.error}</Notice>}
      </form>
    </Modal>
  )
}

export function CredentialsModal({ center, onClose, onSaved }) {
  const [form, setForm] = useState({ username: center.username || '', password: '' })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const save = useAction(useCallback((body) => api.put(`/admin/centers/${center.id}/credentials`, body), [center.id]), { onSuccess: (row, body) => onSaved(row, body.password) })
  const submit = (e) => { e.preventDefault(); save.run(form) }
  return (
    <Modal open onClose={onClose} title={`بيانات دخول ${center.name}`} icon={KeyRound}
      footer={<SubmitButton form="center-credentials-form" pending={save.pending} className="w-full sm:w-auto">حفظ</SubmitButton>}>
      <form id="center-credentials-form" onSubmit={submit} className="space-y-4">
        <Field label="اسم المستخدم" required>{(p) => <input {...p} dir="ltr" autoComplete="off" className="input" value={form.username} onChange={set('username')} />}</Field>
        <Field label="كلمة مرور جديدة" hint="سيبها فاضية لو مش عايز تغيّرها">
          {(p) => <input {...p} dir="ltr" type="text" autoComplete="new-password" className="input" value={form.password} onChange={set('password')} />}
        </Field>
        {save.error && <Notice tone="danger">{save.error}</Notice>}
      </form>
    </Modal>
  )
}
