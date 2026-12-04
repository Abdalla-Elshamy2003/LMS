import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Field, Section } from '../../components/ui'
import { PendingButton } from '../_shared'
import { BLANK_ACADEMY, NEW_ACADEMY_FIELDS } from './academy.config'
import { bindField } from './controls'

/** Admin only: a new independent teacher space together with the teacher's login. */
export default function NewAcademyForm({ busy, onCreate, onCancel }) {
  const [form, setForm] = useState(BLANK_ACADEMY)
  return (
    <Section title="إنشاء مدرس بمساحة مستقلة"
      description="المساحة الجديدة تبدأ بدون طلاب أو كورسات. المدرس يضيف محتواه، والإدارة تقدر تدير مساحته.">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onCreate(form, () => setForm(BLANK_ACADEMY)) }}>
        <div className="grid gap-4 sm:grid-cols-2">
          {NEW_ACADEMY_FIELDS.map(({ key, label, hint, type = 'text', minLength, ltr }) => (
            <Field key={key} label={label} hint={hint} required>
              {(p) => <input {...p} {...bindField(form, setForm, key)} className="input text-start" type={type} minLength={minLength}
                dir={ltr ? 'ltr' : undefined} autoComplete={type === 'password' ? 'new-password' : 'off'} />}
            </Field>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <PendingButton pending={busy} icon={Plus}>إنشاء المساحة</PendingButton>
          <button type="button" className="btn-ghost" onClick={onCancel}>إلغاء</button>
        </div>
      </form>
    </Section>
  )
}
