import { useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import { Field, Section } from '../../components/ui'
import { PendingButton } from '../_shared'
import { BLANK_CREDENTIALS, USERNAME_PATTERN } from './academy.config'
import { bindField } from './controls'

/** Admin only: set or replace the teacher's login. */
export default function CredentialsTab({ busy, onSave }) {
  const [credentials, setCredentials] = useState(BLANK_CREDENTIALS)
  return (
    <Section className="max-w-2xl" title="تعيين اسم المستخدم وكلمة المرور للمستر"
      description="عيّن بيانات الدخول لأول مرة لتفعيل حساب المستر، أو استخدم هذه الشاشة لتغييرها. بيانات الدخول القديمة تُستبدل بعد الحفظ.">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onSave(credentials, () => setCredentials(BLANK_CREDENTIALS)) }}>
        <Field label="اسم المستخدم" required>
          {(p) => <input {...p} {...bindField(credentials, setCredentials, 'username')} pattern={USERNAME_PATTERN} autoComplete="off" dir="ltr" className="input text-start" />}
        </Field>
        <Field label="البريد الإلكتروني (اختياري)" hint="المستر يقدر يدخل بالإيميل ده أو باسم المستخدم.">
          {(p) => <input {...p} {...bindField(credentials, setCredentials, 'email')} type="email" autoComplete="off" dir="ltr" className="input text-start" placeholder="teacher@example.com" />}
        </Field>
        <Field label="كلمة مرور جديدة" required>
          {(p) => <input {...p} {...bindField(credentials, setCredentials, 'password')} type="password" minLength={10} maxLength={72} autoComplete="new-password" className="input" />}
        </Field>
        <PendingButton pending={busy} icon={LockKeyhole}>حفظ وتفعيل حساب المدرس</PendingButton>
      </form>
    </Section>
  )
}
