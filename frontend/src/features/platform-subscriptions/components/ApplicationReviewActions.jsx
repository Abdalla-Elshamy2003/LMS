import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Lock, UserPlus, XCircle } from 'lucide-react'
import { Modal, Spinner } from '../../../components/ui'
import {
  BACKEND_PENDING_NOTE, PROVISIONING_STEPS, REJECT_REASONS, REVIEW_CAPABILITIES, UNAVAILABLE, applicationRef,
  rejectFormComplete, rejectReasonByCode,
} from '../applications'
import { SectionCard, StatusChip, Unavailable } from './ApplicationPrimitives'

const FORM_ID = 'reject-application-form'

/**
 * The rejection flow as designed, in two steps: (1) reason — select or quick-pick chip — and the customer message,
 * required for "other"; (2) a summary with the irreversible-action notice and the final acknowledgement. The final
 * button is enabled only when a backend handler is supplied, REVIEW_CAPABILITIES.canReject is true AND the admin
 * acknowledged; today neither exists, so the flow can be walked through but never submitted.
 */
export function ApplicationRejectDialog({ open, onClose, lead, onConfirm, busy = false, error = '' }) {
  const [reasonCode, setReasonCode] = useState(REJECT_REASONS[0].code)
  const [message, setMessage] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const reason = rejectReasonByCode(reasonCode)
  const complete = rejectFormComplete(reasonCode, message)
  const canConfirm = typeof onConfirm === 'function' && REVIEW_CAPABILITIES.canReject && complete && acknowledged && !busy
  const back = () => { setConfirming(false); setAcknowledged(false) }
  const submit = (e) => {
    e.preventDefault()
    if (!confirming) { if (complete) setConfirming(true); return }
    if (!canConfirm) return
    onConfirm({ reasonCode, customerMessage: message.trim() })
  }
  const footer = (
    <>
      <button type="button" onClick={confirming ? back : onClose} className="btn-ghost">رجوع</button>
      {!confirming ? (
        <button type="submit" form={FORM_ID} disabled={!complete} className="btn-soft text-rose-700 disabled:cursor-not-allowed">متابعة</button>
      ) : (
        <button type="submit" form={FORM_ID} disabled={!canConfirm} aria-disabled={!canConfirm} title={canConfirm ? undefined : BACKEND_PENDING_NOTE}
          className="btn-danger disabled:cursor-not-allowed">
          {busy ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <XCircle size={16} aria-hidden="true" />} تأكيد الرفض
        </button>
      )}
    </>
  )
  return (
    <Modal open={open} onClose={onClose} icon={XCircle} tone="danger" footer={footer} title={<>رفض الطلب — <span dir="ltr">{applicationRef(lead)}</span></>}>
      <form id={FORM_ID} onSubmit={submit} className="space-y-4">
        <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          الرفض هيقفل الطلب وهيتبعت للعميل سبب الرفض. مفيش حساب هيتعمل، ولو وصل دفع فعلاً لازم يترد يدوياً.
        </p>
        <p className="text-xs font-bold text-ink-500" aria-live="polite">الخطوة {confirming ? 2 : 1} من 2 — {confirming ? 'تأكيد الرفض' : 'سبب الرفض والرسالة'}</p>

        {!confirming ? (
          <>
            <div>
              <label className="label" htmlFor="reject-reason">سبب الرفض</label>
              <select id="reject-reason" className="input" value={reasonCode} onChange={(e) => setReasonCode(e.target.value)}>
                {REJECT_REASONS.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
              </select>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="اختيار سريع لسبب الرفض">
                {REJECT_REASONS.map((r) => (
                  <button key={r.code} type="button" onClick={() => setReasonCode(r.code)} aria-pressed={r.code === reasonCode}
                    className={`inline-flex min-h-[36px] items-center rounded-full border px-3.5 text-xs font-semibold transition ${r.code === reasonCode ? 'border-rose-600 bg-rose-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-ink-400 hover:bg-ink-50'}`}>
                    {r.short}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="reject-message">
                رسالة للعميل <span className="font-normal text-ink-500">(تظهر في الإيميل{reasonCode === 'OTHER' ? ' — مطلوبة مع "أخرى"' : ''})</span>
              </label>
              <textarea id="reject-message" className="input" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="اشرح للعميل إيه اللي ناقص أو إيه البديل." />
            </div>
          </>
        ) : (
          <>
            <dl className="space-y-2 rounded-xl bg-ink-50 p-4 text-sm">
              <div><dt className="text-xs text-ink-500">سبب الرفض</dt><dd className="font-bold text-ink-900">{reason?.label}</dd></div>
              <div><dt className="text-xs text-ink-500">رسالة للعميل</dt><dd className="whitespace-pre-wrap text-ink-700">{message.trim() || <span className="text-ink-400">بدون رسالة</span>}</dd></div>
            </dl>
            <label className="flex items-start gap-2 text-sm text-ink-700">
              <input type="checkbox" className="mt-1" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />
              أؤكد إني راجعت الطلب وإن الرفض نهائي لهذا الطلب.
            </label>
          </>
        )}

        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">{error}</p>}
        <p className="rounded-xl bg-ink-100 px-3 py-2 text-xs font-bold text-ink-600"><Lock size={12} className="me-1 inline" aria-hidden="true" /> {REVIEW_CAPABILITIES.reason}</p>
      </form>
    </Modal>
  )
}

/**
 * Step 2 of the review: provisioning status and the approve / reject actions. Both actions are disabled until the
 * backend exposes them (REVIEW_CAPABILITIES) and a handler is passed in; the server must also restrict them to
 * SUPER_ADMIN, since BRANCH_ADMIN can open this page. Nothing here simulates an outcome.
 */
export default function ApplicationReviewActions({ lead, provisioning = null, onApprove, onReject, busy = false, error = '' }) {
  const [rejecting, setRejecting] = useState(false)
  // Each opening mounts a fresh dialog (new key), so it always starts at step 1 with nothing filled in. Resetting on
  // close instead would flash step 1 while the dialog animates out.
  const [rejectSession, setRejectSession] = useState(0)
  const openReject = () => { setRejectSession((n) => n + 1); setRejecting(true) }
  const canApprove = REVIEW_CAPABILITIES.canApprove && typeof onApprove === 'function' && !busy
  return (
    <SectionCard step={2} icon={UserPlus} title="اعتماد الطلب وإنشاء الحساب" aside={<StatusChip icon={Lock}>مقفول — {BACKEND_PENDING_NOTE}</StatusChip>}>
      <div className="grid gap-3 sm:grid-cols-3">
        {PROVISIONING_STEPS.map((step) => (
          <div key={step.key} className="rounded-xl bg-ink-50 p-4">
            <p className="text-sm font-bold text-ink-800">{step.label}</p>
            <p className="mt-1 text-xs">{provisioning?.[step.key] ? <span className="font-bold text-ink-800">{provisioning[step.key]}</span> : <Unavailable note={BACKEND_PENDING_NOTE} />}</p>
          </div>
        ))}
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800">{error}</p>}
      <p className="mt-4 text-xs text-ink-600">{REVIEW_CAPABILITIES.reason} الحالة الفعلية للاعتماد: {UNAVAILABLE}.</p>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={openReject} className="btn-soft text-rose-700">
          <XCircle size={16} aria-hidden="true" /> رفض الطلب
        </button>
        <button type="button" disabled={!canApprove} aria-disabled={!canApprove} title={canApprove ? undefined : BACKEND_PENDING_NOTE}
          onClick={() => canApprove && onApprove()} className="btn-primary disabled:cursor-not-allowed">
          {busy ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <CheckCircle2 size={16} aria-hidden="true" />} اعتماد الطلب
        </button>
      </div>
      <ApplicationRejectDialog key={rejectSession} open={rejecting} onClose={() => setRejecting(false)} lead={lead} onConfirm={onReject} busy={busy} />
    </SectionCard>
  )
}
