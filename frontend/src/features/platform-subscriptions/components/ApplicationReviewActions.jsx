import { useState } from 'react'
import { CheckCircle2, UserPlus, XCircle } from 'lucide-react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { Field as FormField, Modal, Tag } from '../../../components/ui'
import { Notice, PendingButton } from '../../_shared'
import { fmtDateTime } from '../../../lib/format'
import { REJECT_REASONS, accountProblems, applicationStatus, canApprove, canReject, rejectFormComplete, rejectReasonByCode } from '../applications'
import { Field, SectionCard } from './ApplicationPrimitives'

/** Opens the account the payment was for. The password is typed here once and handed over by the admin; it is never emailed. */
function ApproveDialog({ application, pending, error, onConfirm, onClose }) {
  const teacher = application.accountType === 'TEACHER'
  const [form, setForm] = useState({ username: '', password: '', slug: '' })
  const [problems, setProblems] = useState({})
  const input = (key, more) => (p) => (
    <input {...p} {...more} dir="ltr" autoComplete="off" className="input" value={form[key]}
      onChange={(e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setProblems((x) => ({ ...x, [key]: '' })) }} />
  )
  const submit = (e) => {
    e.preventDefault()
    const found = accountProblems(form, application.accountType)
    setProblems(found)
    if (!Object.keys(found).length) onConfirm({ username: form.username.trim(), password: form.password, slug: teacher ? form.slug.trim() : null })
  }
  return (
    <Modal open onClose={onClose} dismissable={!pending} icon={UserPlus} title={`افتح حساب ${application.applicantName}`}
      footer={(
        <>
          <PendingButton form="approve-form" pending={pending} icon={CheckCircle2}>اقبل وافتح الحساب</PendingButton>
          <button type="button" className="btn-ghost" disabled={pending} onClick={onClose}>رجوع</button>
        </>
      )}>
      <form id="approve-form" onSubmit={submit} noValidate className="space-y-4">
        <FormField label="اسم المستخدم" required error={problems.username}>{input('username', { maxLength: 50 })}</FormField>
        <FormField label="كلمة المرور" required error={problems.password} hint="احفظها وسلّمها للعميل بنفسك. مش هتظهر تاني ومش بتتبعت في الإيميل.">{input('password', { maxLength: 72 })}</FormField>
        {teacher && <FormField label="عنوان صفحة المدرس" required error={problems.slug} hint="بيظهر في رابط الصفحة، زي mr-ahmed.">{input('slug', { maxLength: 70 })}</FormField>}
        <p className="text-sm leading-6 text-ink-600">الاشتراك هيبدأ على خطة <bdi>{application.plan.name}</bdi>.</p>
        <Notice tone="danger">{error}</Notice>
      </form>
    </Modal>
  )
}

/** Closes the application for good with a reason the applicant reads. Money that did arrive is returned by hand. */
function RejectDialog({ application, pending, error, onConfirm, onClose }) {
  const [reasonCode, setReasonCode] = useState(REJECT_REASONS[0].code)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (!rejectFormComplete(reasonCode, message)) { setProblem('اكتب للعميل السبب.'); return }
    onConfirm({ reasonCode, customerMessage: message.trim() || null })
  }
  return (
    <Modal open onClose={onClose} dismissable={!pending} icon={XCircle} tone="danger" title={`ترفض طلب ${application.applicantName}؟`}
      footer={(
        <>
          <PendingButton form="reject-form" pending={pending} className="btn-danger">ارفض الطلب</PendingButton>
          <button type="button" className="btn-ghost" disabled={pending} onClick={onClose}>رجوع</button>
        </>
      )}>
      <form id="reject-form" onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm leading-6 text-ink-700">الرفض نهائي للطلب ده ومفيش حساب هيتفتح.{application.applicationStatus === 'PAYMENT_CONFIRMED' && <b> الدفع متأكد، فلازم ترجّع المبلغ للعميل بنفسك.</b>}</p>
        <FormField label="السبب">
          {(p) => <select {...p} className="input" value={reasonCode} onChange={(e) => { setReasonCode(e.target.value); setProblem('') }}>{REJECT_REASONS.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}</select>}
        </FormField>
        <FormField label="رسالة للعميل" required={reasonCode === 'OTHER'} error={problem} hint="بتظهر له في صفحة متابعة الطلب.">
          {(p) => <textarea {...p} className="input" rows={3} maxLength={500} value={message} onChange={(e) => { setMessage(e.target.value); setProblem('') }} />}
        </FormField>
        <Notice tone="danger">{error}</Notice>
      </form>
    </Modal>
  )
}

/** Step 2 of the review: open the account once the payment is confirmed, or turn the application down. */
export default function ApplicationReviewActions({ application, onChanged }) {
  const [dialog, setDialog] = useState('')
  const act = useAction((path, body) => api.post(`/platform/admin/applications/${application.id}/${path}`, body), {
    onSuccess: () => { onChanged(dialog === 'approve' ? 'الحساب اتفتح والاشتراك بدأ. سلّم العميل اسم المستخدم وكلمة المرور.' : 'الطلب اترفض.'); setDialog('') },
  })
  const open = (name) => { act.clearError(); setDialog(name) }
  const { applicationStatus: state, review } = application
  const s = applicationStatus(state)
  const shared = { application, pending: act.pending, error: act.error, onClose: () => setDialog('') }
  return (
    <SectionCard step={2} icon={UserPlus} title="قرار الطلب" aside={<Tag tone={s.tone}>{s.label}</Tag>}>
      {canReject(state) ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-600">{canApprove(state) ? 'الدفع متأكد. اقبل الطلب عشان تفتح الحساب.' : 'القبول بيتفتح بعد تسجيل وصول الدفع.'}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => open('reject')} className="btn-ghost text-rose-700"><XCircle size={16} aria-hidden="true" /> ارفض الطلب</button>
            {canApprove(state) && <button type="button" onClick={() => open('approve')} className="btn-primary"><CheckCircle2 size={16} aria-hidden="true" /> اقبل وافتح الحساب</button>}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="القرار" value={`${review?.decidedBy || 'الإدارة'} · ${fmtDateTime(review?.decidedAt)}`} />
          {state === 'APPROVED' && <Field label="اسم المستخدم" value={review?.username && <bdi dir="ltr">{review.username}</bdi>} />}
          {state === 'REJECTED' && <Field label="السبب" value={rejectReasonByCode(review?.rejectReason)?.label} />}
          {review?.rejectMessage && <div className="sm:col-span-2"><Field label="الرسالة للعميل" value={review.rejectMessage} /></div>}
        </div>
      )}
      {dialog === 'approve' && <ApproveDialog {...shared} onConfirm={(body) => act.run('approve', body)} />}
      {dialog === 'reject' && <RejectDialog {...shared} onConfirm={(body) => act.run('reject', body)} />}
    </SectionCard>
  )
}
