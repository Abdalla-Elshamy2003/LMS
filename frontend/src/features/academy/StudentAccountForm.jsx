import { Save } from 'lucide-react'
import { EmptyState, Field, Section } from '../../components/ui'
import { PendingButton } from '../_shared'
import { USERNAME_PATTERN } from './academy.config'
import { CheckField, bindField } from './controls'

/** Creates a student account, or edits which courses an existing one may open. */
export default function StudentAccountForm({ account, setAccount, editing, courses, busy, onSubmit, onCancel }) {
  const toggleCourse = (id, on) => setAccount((f) => ({ ...f, courseIds: on ? [...f.courseIds, id] : f.courseIds.filter((x) => x !== id) }))
  return (
    <Section title={editing ? `تعديل كورسات ${account.fullName}` : 'حساب طالب جديد'}>
      <form onSubmit={(e) => { e.preventDefault(); onSubmit() }} className="space-y-4">
        <Field label="اسم الطالب" required>{(p) => <input {...p} {...bindField(account, setAccount, 'fullName')} className="input" autoComplete="off" />}</Field>
        {!editing && (
          <Field label="اسم المستخدم" required>
            {(p) => <input {...p} {...bindField(account, setAccount, 'username')} pattern={USERNAME_PATTERN} autoComplete="off" dir="ltr" className="input text-start" />}
          </Field>
        )}
        <Field label={editing ? 'كلمة مرور جديدة (اختياري)' : 'كلمة المرور'} required={!editing}>
          {(p) => <input {...p} {...bindField(account, setAccount, 'password')} type="password" minLength={10} maxLength={72} autoComplete="new-password" className="input" />}
        </Field>
        <fieldset>
          <legend className="label">الكورسات المسموح بها</legend>
          {courses.length === 0 ? (
            <div className="rounded-xl border border-ink-200">
              <EmptyState topic="courses" compact title="لا توجد كورسات فعلية بعد" hint="أضف كورساً من مساحة المستر، ثم حدد إتاحته للطالب." />
            </div>
          ) : (
            <div className="max-h-64 overflow-auto rounded-xl border border-ink-200 px-3">
              {courses.map((c) => (
                <CheckField key={c.id} label={c.title} checked={account.courseIds.includes(c.id)} onChange={(on) => toggleCourse(c.id, on)} />
              ))}
            </div>
          )}
          <p className="field-hint">الطالب يشوف الكورسات المختارة فقط. إلغاء الاختيار يوقف الوصول للكورس مع الاحتفاظ بسجل تعلّمه.</p>
        </fieldset>
        <div className="flex flex-col gap-2">
          <PendingButton pending={busy} icon={Save} className="btn-primary w-full">{editing ? 'حفظ إتاحة الكورسات' : 'إنشاء الحساب'}</PendingButton>
          {editing && <button type="button" className="btn-ghost w-full" onClick={onCancel}>إلغاء التعديل</button>}
        </div>
      </form>
    </Section>
  )
}
