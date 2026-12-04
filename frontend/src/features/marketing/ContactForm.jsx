import { useCallback, useState } from 'react'
import { CheckCircle2, Send } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Spinner } from '../../components/ui'

const INSTITUTION_TYPES = ['مدرس مستقل', 'أكاديمية أونلاين', 'مركز تدريب', 'مدرسة', 'جامعة', 'أخرى']
const STUDENT_RANGES = ['1 - 50', '50 - 200', '200 - 500', '500 - 1,000', 'أكثر من 1,000']
const EMPTY = { fullName: '', email: '', phone: '', institutionType: '', expectedStudents: '', message: '' }

/** The contact request form. Posts to /public/contact and swaps to a confirmation once the server accepts it. */
export default function ContactForm() {
  const [form, setForm] = useState(EMPTY)
  const [done, setDone] = useState(false)
  const send = useAction(useCallback((body) => api.post('/public/contact', body), []), { onSuccess: () => setDone(true) })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = (e) => { e.preventDefault(); send.run(form) }

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center py-10 text-center">
        <CheckCircle2 size={52} className="text-emerald-600" aria-hidden="true" />
        <h2 className="mt-4 text-2xl font-bold text-ink-900">تم استلام رسالتك بنجاح!</h2>
        <p className="mt-2 text-ink-600">سيتواصل معك فريقنا في أقرب وقت ممكن.</p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <h2 className="text-2xl font-bold text-ink-900">أرسل رسالتك</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="الاسم الكامل" required>{(p) => <input {...p} className="input" autoComplete="name" value={form.fullName} onChange={set('fullName')} placeholder="اسمك الكامل" />}</Field>
        <Field label="البريد الإلكتروني" required>{(p) => <input {...p} type="email" dir="ltr" className="input text-start" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />}</Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="رقم الموبايل">{(p) => <input {...p} type="tel" inputMode="tel" dir="ltr" className="input text-end" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="01xxxxxxxxx" />}</Field>
        <Field label="نوع المؤسسة">
          {(p) => (
            <select {...p} className="input" value={form.institutionType} onChange={set('institutionType')}>
              <option value="">اختر نوع المؤسسة...</option>
              {INSTITUTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          )}
        </Field>
      </div>
      <Field label="عدد الطلاب المتوقع">
        {(p) => (
          <select {...p} className="input" value={form.expectedStudents} onChange={set('expectedStudents')}>
            <option value="">اختر...</option>
            {STUDENT_RANGES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        )}
      </Field>
      <Field label="رسالتك">{(p) => <textarea {...p} className="input" rows={4} value={form.message} onChange={set('message')} placeholder="كيف يمكننا مساعدتك؟" />}</Field>
      {send.error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">{send.error}</p>}
      <button type="submit" disabled={send.pending} className="btn-primary btn-lg w-full">
        {send.pending ? <><Spinner className="h-5 w-5 border-white/40 border-t-white" /> جارٍ الإرسال…</> : <>أرسل رسالتك <Send size={18} aria-hidden="true" /></>}
      </button>
    </form>
  )
}
