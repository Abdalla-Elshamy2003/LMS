import { useState } from 'react'
import { CheckCircle2, Receipt } from 'lucide-react'
import { Field, Modal } from '../../../components/ui'
import { Notice, PendingButton } from '../../_shared'
import { PAYMENT_METHODS } from '../billing'
import { fmtPlanMoney } from '../plans'
import { cairoToday, confirmBody, confirmProblems, emptyConfirm } from '../paymentForm'

const FORM_ID = 'confirm-transfer-form'

/**
 * The one way an administrator says money for a platform rental arrived: a first payment, an owner's claim, a renewal
 * they paid without sending it, or an owner's first plan. `required` is the server's amount; what the customer typed
 * comes in `initial` and is only a starting point. `children` are fields that belong to the caller, above the payment.
 */
export default function ConfirmTransferDialog({ title, required = null, initial, children, effect, confirmLabel = 'أكّد وصول المبلغ', pending, error, check, onConfirm, onClose }) {
  const [form, setForm] = useState(() => emptyConfirm({ amount: required, ...initial }))
  const [problems, setProblems] = useState({})
  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setProblems((p) => ({ ...p, [key]: '' })) }
  const text = (key) => ({ value: form[key], onChange: (e) => set(key, e.target.value) })
  const submit = (e) => {
    e.preventDefault()
    const found = confirmProblems(form, required)
    setProblems(found)
    const ready = check ? check() : true
    if (ready && !Object.keys(found).length) onConfirm(confirmBody(form))
  }
  return (
    <Modal open wide onClose={onClose} dismissable={!pending} icon={Receipt} title={title}
      footer={(
        <>
          <PendingButton form={FORM_ID} pending={pending} icon={CheckCircle2}>{confirmLabel}</PendingButton>
          <button type="button" className="btn-ghost" disabled={pending} onClick={onClose}>رجوع</button>
        </>
      )}>
      <form id={FORM_ID} onSubmit={submit} noValidate className="space-y-4">
        {children}
        {required != null && <p className="rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-700">المطلوب: <b className="text-ink-900"><bdi>{fmtPlanMoney(required)}</bdi></b></p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="المبلغ اللي وصل (ج.م)" required error={problems.receivedAmount}>
            {(p) => <input {...p} dir="ltr" type="number" min="0" step="0.01" inputMode="decimal" className="input" {...text('receivedAmount')} />}
          </Field>
          <Field label="رقم العملية في كشف الحساب" required error={problems.reference}>
            {(p) => <input {...p} dir="ltr" className="input" maxLength={120} autoComplete="off" {...text('reference')} />}
          </Field>
          <Field label="تاريخ وصول المبلغ" required error={problems.receivedOn}>
            {(p) => <input {...p} type="date" max={cairoToday()} className="input" {...text('receivedOn')} />}
          </Field>
          <Field label="طريقة التحويل">
            {(p) => <select {...p} className="input" {...text('method')}>{Object.entries(PAYMENT_METHODS).map(([v, m]) => <option key={v} value={v}>{m.label}</option>)}</select>}
          </Field>
        </div>
        <Field label="ملاحظات (اختياري، للإدارة بس)">
          {(p) => <textarea {...p} rows={2} maxLength={500} className="input" {...text('notes')} />}
        </Field>
        {effect && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-900">{effect}</p>}
        <div>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border border-ink-200 px-4 py-3 text-sm font-semibold text-ink-800">
            <input type="checkbox" required aria-invalid={Boolean(problems.verified)} aria-describedby={problems.verified ? 'transfer-verified-error' : undefined}
              className="h-5 w-5 shrink-0 accent-brand-600" checked={form.verified} onChange={(e) => set('verified', e.target.checked)} />
            راجعت كشف الحساب بنفسي والمبلغ وصل فعلاً
          </label>
          {problems.verified && <p id="transfer-verified-error" role="alert" className="field-error mt-1 text-xs font-semibold text-rose-700">{problems.verified}</p>}
        </div>
        <Notice tone="danger">{error}</Notice>
      </form>
    </Modal>
  )
}
