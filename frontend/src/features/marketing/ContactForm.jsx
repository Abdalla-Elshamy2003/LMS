import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Send } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Spinner } from '../../components/ui'
import PlanSelector, { ExpectedTeachersField, PlanNextStepNotice } from '../platform-subscriptions/components/PlanSelector'
import SubscriptionPendingNotice from '../platform-subscriptions/components/SubscriptionPendingNotice'
import { findPlan, studentRangeHint } from '../platform-subscriptions/plans'
import { usePlatformPlans } from '../platform-subscriptions/usePlatformPlans'
import {
  APPLICANT_TYPES, MESSAGE_MAX, applicantType, applicantTypesFor, applicationRequest, requestKeeper, resolveApplicantType, saveApplication,
} from '../platform-subscriptions/applicationFlow'
import { submitApplication } from '../platform-subscriptions/applicationsApi'
import { applyPlanSummary, buildPlanSummary, summaryEdited } from '../platform-subscriptions/contactPlanSummary'
import { WHATSAPP_HREF } from './contactChannels'
import { INQUIRY_LIMITS, inquiryProblems } from './inquiryRules'

const TEACHER_INSTITUTION = 'مدرس مستقل'
const INSTITUTION_TYPES = [TEACHER_INSTITUTION, 'أكاديمية أونلاين', 'مركز تدريب', 'مدرسة', 'جامعة', 'أخرى']
const STUDENT_RANGES = ['1 - 50', '50 - 200', '200 - 500', '500 - 1,000', 'أكثر من 1,000']
const CONTACT_FIELDS = ['fullName', 'email', 'phone', 'institutionType', 'expectedStudents', 'message']
const EMPTY = { fullName: '', email: '', phone: '', institutionName: '', institutionType: '', expectedStudents: '', expectedTeachers: '', message: '' }

/** Who the subscription is for. A plan that accepts one kind only leaves nothing to choose. */
function ApplicantTypeField({ plan, value, onChange }) {
  const allowed = applicantTypesFor(plan)
  return (
    <fieldset>
      <legend className="label">نوع الحساب <span className="text-rose-600" aria-hidden="true">*</span></legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {APPLICANT_TYPES.map((t) => {
          const off = !allowed.includes(t)
          return (
            <label key={t.key} className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-4 text-sm font-semibold ${off ? 'cursor-not-allowed border-ink-200 bg-ink-50 text-ink-400' : value === t.key ? 'border-brand-600 bg-brand-50 text-brand-800' : 'cursor-pointer border-ink-300 text-ink-700'}`}>
              <input type="radio" name="accountType" value={t.key} required disabled={off} checked={value === t.key} onChange={() => onChange(t.key)} className="accent-brand-600" />
              {t.label}{off && <span className="text-xs font-normal">(غير متاح في الخطة دي)</span>}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/**
 * The contact form. What is chosen decides where it goes: a plan sold online is an application (POST
 * /public/platform/applications, then /application-status); no plan, a quote plan or a plan not sold online is a
 * plain inquiry (POST /public/contact), which never makes an invoice.
 */
export default function ContactForm() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const catalogue = usePlatformPlans()
  const { reload: reloadPlans } = catalogue
  const [planKey, setPlanKey] = useState(() => searchParams.get('plan') || '')
  const [chosenType, setChosenType] = useState('')
  const [summary, setSummary] = useState('') // the plan summary last placed in an inquiry's message
  const [form, setForm] = useState(EMPTY)
  const [inquirySent, setInquirySent] = useState(false)
  const [keyFor] = useState(() => requestKeeper())

  const plan = findPlan(catalogue.data, planKey)
  const applying = Boolean(plan?.purchasable)
  const accountType = applying ? resolveApplicantType(plan, chosenType) : ''
  const isCenter = accountType === 'CENTER'
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  // An inquiry about a plan carries a visible, editable summary in its message; an application has real fields instead.
  // Once the person edits the summary their text is left alone and a note asks them to review it.
  const nextSummary = plan && !applying ? buildPlanSummary(plan, form.expectedTeachers) : ''
  const messageRef = useRef('')
  messageRef.current = form.message
  useEffect(() => {
    if (nextSummary === summary) return
    const result = applyPlanSummary(messageRef.current, summary, nextSummary)
    if (!result.applied) return
    setForm((f) => ({ ...f, message: result.message }))
    setSummary(nextSummary)
  }, [nextSummary, summary])

  const send = useAction(useCallback(async ({ application, inquiry }) => {
    if (!application) return api.post('/public/contact', inquiry)
    try {
      return await submitApplication(application, keyFor(application))
    } catch (err) {
      if (err.catalogueChanged) reloadPlans()
      throw err
    }
  }, [keyFor, reloadPlans]), {
    onSuccess: (data, { application }) => {
      if (!application) { setInquirySent(true); return }
      saveApplication(data)
      navigate('/application-status', { replace: true })
    },
  })
  // An application keeps the browser's own checks; an inquiry says what is wrong next to each field.
  const [checked, setChecked] = useState(false)
  const problems = checked && !applying ? inquiryProblems(form) : {}
  const submit = (e) => {
    e.preventDefault()
    setChecked(true)
    if (!applying && Object.keys(inquiryProblems(form)).length > 0) return
    send.run(applying
      ? { application: applicationRequest({ ...form, accountType }, plan) }
      : { inquiry: Object.fromEntries(CONTACT_FIELDS.map((k) => [k, form[k]])) })
  }

  if (inquirySent && plan) return <SubscriptionPendingNotice plan={plan} email={form.email} whatsappHref={WHATSAPP_HREF} />
  if (inquirySent) {
    return (
      <div role="status" className="flex flex-col items-center py-10 text-center">
        <CheckCircle2 size={52} className="text-emerald-600" aria-hidden="true" />
        <h2 className="mt-4 text-2xl font-bold text-ink-900">تم استلام رسالتك بنجاح!</h2>
        <p className="mt-2 text-ink-600">سيتواصل معك فريقنا في أقرب وقت ممكن.</p>
      </div>
    )
  }

  const studentHint = studentRangeHint(plan, form.expectedStudents)
  const title = applying ? 'اطلب اشتراكك' : plan?.custom ? 'اطلب عرض سعر' : 'أرسل رسالتك'
  // Waiting for the plan named in the link: sending now would turn an application into a plain inquiry.
  const resolvingPlan = Boolean(planKey) && catalogue.loading && !catalogue.data
  return (
    <form onSubmit={submit} className="space-y-4" noValidate={!applying}>
      <h2 className="text-2xl font-bold text-ink-900">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="الاسم الكامل" required error={problems.fullName}>{(p) => <input {...p} className="input" autoComplete="name" maxLength={applying ? 255 : INQUIRY_LIMITS.fullName} value={form.fullName} onChange={set('fullName')} placeholder="اسمك الكامل" />}</Field>
        <Field label="البريد الإلكتروني" required error={problems.email}>{(p) => <input {...p} type="email" dir="ltr" className="input text-start" autoComplete="email" maxLength={applying ? 255 : INQUIRY_LIMITS.email} value={form.email} onChange={set('email')} placeholder="you@example.com" />}</Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="رقم الموبايل" required={applying} error={problems.phone}>
          {(p) => (
            <input {...p} type="tel" inputMode="tel" dir="ltr" className="input text-end" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="01xxxxxxxxx"
              {...(applying ? { pattern: '[+0-9\\(\\)\\. \\-]{7,40}', title: 'أرقام فقط، من 7 إلى 40 خانة' } : {})} />
          )}
        </Field>
        {(!applying || isCenter) && (
          <Field label="نوع المؤسسة">
            {(p) => (
              <select {...p} className="input" value={form.institutionType} onChange={set('institutionType')}>
                <option value="">اختر نوع المؤسسة...</option>
                {INSTITUTION_TYPES.filter((t) => !isCenter || t !== TEACHER_INSTITUTION).map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            )}
          </Field>
        )}
      </div>
      <PlanSelector catalogue={catalogue} plan={plan} missing={Boolean(planKey && catalogue.data && !plan)} onChange={setPlanKey} />
      {applying && (
        <>
          <ApplicantTypeField plan={plan} value={accountType} onChange={setChosenType} />
          <Field label={applicantType(accountType)?.institution || 'اسم المؤسسة'} required>
            {(p) => <input {...p} className="input" autoComplete="organization" maxLength={255} value={form.institutionName} onChange={set('institutionName')} />}
          </Field>
        </>
      )}
      <Field label="عدد الطلاب المتوقع"
        hint={studentHint && <span className={studentHint.overLimit ? 'font-bold text-amber-700' : undefined}>{studentHint.text}</span>}>
        {(p) => (
          <select {...p} className="input" value={form.expectedStudents} onChange={set('expectedStudents')}>
            <option value="">اختر...</option>
            {STUDENT_RANGES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        )}
      </Field>
      <ExpectedTeachersField plan={plan} value={form.expectedTeachers} onChange={(count) => setForm((f) => ({ ...f, expectedTeachers: count }))} />
      <Field label="رسالتك">{(p) => <textarea {...p} className="input" rows={4} maxLength={applying ? MESSAGE_MAX : INQUIRY_LIMITS.message} value={form.message} onChange={set('message')} placeholder="كيف يمكننا مساعدتك؟" />}</Field>
      {summaryEdited(form.message, summary) && (
        <p role="status" className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">
          عدّلت ملخص الخطة في رسالتك، فمش هنغيّره تلقائياً — راجعه قبل الإرسال عشان يطابق الخطة اللي اخترتها.
        </p>
      )}
      <PlanNextStepNotice plan={plan} />
      {send.error && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">{send.error}</p>}
      <button type="submit" disabled={send.pending || resolvingPlan} className="btn-primary btn-lg w-full">
        {send.pending ? <><Spinner className="h-5 w-5 border-white/40 border-t-white" /> جارٍ الإرسال…</> : <>{applying ? 'أرسل طلب الاشتراك' : title} <Send size={18} aria-hidden="true" /></>}
      </button>
    </form>
  )
}
