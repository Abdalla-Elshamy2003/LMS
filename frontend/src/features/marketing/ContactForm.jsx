import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Send } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Spinner } from '../../components/ui'
import PlanSelector, { ExpectedTeachersField, PlanPaymentNotice } from '../platform-subscriptions/components/PlanSelector'
import ContactPaymentSection from '../platform-subscriptions/components/ContactPaymentSection'
import SubscriptionPendingNotice from '../platform-subscriptions/components/SubscriptionPendingNotice'
import { planByKey, studentRangeHint } from '../platform-subscriptions/plans'
import { applyPlanSummary, buildPlanSummary, summaryEdited } from '../platform-subscriptions/contactPlanSummary'
import { WHATSAPP_HREF } from './contactChannels'

const INSTITUTION_TYPES = ['مدرس مستقل', 'أكاديمية أونلاين', 'مركز تدريب', 'مدرسة', 'جامعة', 'أخرى']
const STUDENT_RANGES = ['1 - 50', '50 - 200', '200 - 500', '500 - 1,000', 'أكثر من 1,000']
const EMPTY = { fullName: '', email: '', phone: '', institutionType: '', expectedStudents: '', message: '' }

/** The contact request form. Posts to /public/contact and swaps to a confirmation once the server accepts it. */
export default function ContactForm() {
  const [searchParams] = useSearchParams()
  // A plan picked on the plans page arrives as /contact?plan=growth; unknown values mean "no plan", as before.
  // The plan and expected teachers live outside `form`, so the request body stays the same six fields it always was;
  // their only trace is the visible, editable summary placed in the message (unverified lead text).
  const [planKey, setPlanKey] = useState(() => planByKey(searchParams.get('plan'))?.key || '')
  const [expectedTeachers, setExpectedTeachers] = useState('')
  const [summary, setSummary] = useState(() => buildPlanSummary(planByKey(planKey), '')) // the summary text last placed in the message
  const [form, setForm] = useState(() => ({ ...EMPTY, message: summary }))
  const [done, setDone] = useState(false)
  const send = useAction(useCallback((body) => api.post('/public/contact', body), []), { onSuccess: () => setDone(true) })
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = (e) => { e.preventDefault(); send.run(form) }

  const plan = planByKey(planKey)
  const studentHint = studentRangeHint(plan, form.expectedStudents)
  const summaryTouched = summaryEdited(form.message, summary)

  // Keeps the summary in step with the plan fields while it is intact. Once the person has edited it, their text is
  // left alone and a note under the message asks them to review it.
  const syncSummary = (nextPlanKey, nextTeachers) => {
    const next = buildPlanSummary(planByKey(nextPlanKey), nextTeachers)
    const result = applyPlanSummary(form.message, summary, next)
    if (!result.applied) return
    setForm((f) => ({ ...f, message: result.message }))
    setSummary(next)
  }
  const choosePlan = (key) => { setPlanKey(key); syncSummary(key, expectedTeachers) }
  const chooseTeachers = (count) => { setExpectedTeachers(count); syncSummary(planKey, count) }

  // Design 06: a plan request swaps the form for the pending-review card; a plain message keeps the thank-you card.
  if (done && plan) return <SubscriptionPendingNotice plan={plan} email={form.email} whatsappHref={WHATSAPP_HREF} />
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
      <h2 className="text-2xl font-bold text-ink-900">{plan ? 'اطلب اشتراكك' : 'أرسل رسالتك'}</h2>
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
      <PlanSelector value={planKey} onChange={choosePlan} />
      <Field label="عدد الطلاب المتوقع"
        hint={studentHint && <span className={studentHint.overLimit ? 'font-bold text-amber-700' : undefined}>{studentHint.text}</span>}>
        {(p) => (
          <select {...p} className="input" value={form.expectedStudents} onChange={set('expectedStudents')}>
            <option value="">اختر...</option>
            {STUDENT_RANGES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        )}
      </Field>
      <ExpectedTeachersField plan={plan} value={expectedTeachers} onChange={chooseTeachers} />
      <Field label="رسالتك">{(p) => <textarea {...p} className="input" rows={4} value={form.message} onChange={set('message')} placeholder="كيف يمكننا مساعدتك؟" />}</Field>
      {summaryTouched && (
        <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">
          عدّلت ملخص الاشتراك في رسالتك، فمش هنغيّره تلقائياً — راجعه قبل الإرسال عشان يطابق الخطة اللي اخترتها.
        </p>
      )}
      <PlanPaymentNotice plan={plan} />
      <ContactPaymentSection plan={plan} />
      {send.error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">{send.error}</p>}
      <button type="submit" disabled={send.pending} className="btn-primary btn-lg w-full">
        {send.pending ? <><Spinner className="h-5 w-5 border-white/40 border-t-white" /> جارٍ الإرسال…</> : <>{plan ? 'أرسل الطلب' : 'أرسل رسالتك'} <Send size={18} aria-hidden="true" /></>}
      </button>
    </form>
  )
}
