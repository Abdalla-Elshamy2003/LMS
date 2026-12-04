import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Section } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import { BLANK_ASSISTANT } from './desk.config'

/** Creates an assistant login (email + password) inside the teacher's space. */
export default function NewAssistantForm({ base, onCreated }) {
  const [form, setForm] = useState(BLANK_ASSISTANT)
  const create = useAction((body) => api.post(base, body), { onSuccess: () => { setForm(BLANK_ASSISTANT); onCreated() } })
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (e) => { e.preventDefault(); create.run(form) }

  return (
    <Section title="مساعد جديد" className="self-start"
      description="المساعد بيشتغل معاك على كل حاجة في مساحتك: الطلاب، الكورسات، الحضور، التصحيح، والمهام اللي إنت بتكلّفه بيها. مش هيقدر يغيّر بيانات الدفع أو ينشر الصفحة أو يضيف مساعدين.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="الاسم" required>
          {(p) => <input {...p} className="input" maxLength={120} autoComplete="off" value={form.fullName} onChange={set('fullName')} />}
        </Field>
        <Field label="البريد الإلكتروني (اسم الدخول)" required>
          {(p) => <input {...p} type="email" dir="ltr" autoComplete="off" className="input text-end" placeholder="assistant@example.com" value={form.email} onChange={set('email')} />}
        </Field>
        <Field label="رقم الهاتف (اختياري)">
          {(p) => <input {...p} type="tel" dir="ltr" autoComplete="off" className="input text-end" maxLength={25} value={form.phone} onChange={set('phone')} />}
        </Field>
        <Field label="كلمة المرور" required>
          {(p) => <input {...p} type="password" dir="ltr" autoComplete="new-password" className="input text-end" value={form.password} onChange={set('password')} />}
        </Field>
        <Notice tone="danger">{create.error}</Notice>
        <PendingButton pending={create.pending} icon={UserPlus} className="btn-primary w-full">إنشاء الحساب</PendingButton>
      </form>
    </Section>
  )
}
