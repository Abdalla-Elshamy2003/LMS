import { useState } from 'react'
import { ListPlus } from 'lucide-react'
import { Field, Modal } from '../../../components/ui'
import { Notice, PendingButton } from '../../_shared'
import { APPLICANT_TYPES } from '../applicationFlow'
import { STORAGE_UNITS } from '../plans'
import { blankPlan, planErrors, planRequest } from '../planDraft'

const FORM_ID = 'platform-plan-form'

/** A limit is a number or explicitly "no limit"; leaving it out is not an option for a priced plan. */
function LimitField({ label, limit, error, onChange, children }) {
  const unlimited = limit.mode === 'UNLIMITED'
  return (
    <div>
      <Field label={label} required={!unlimited} error={error}>
        {(p) => (
          <div className="flex gap-2">
            <input {...p} className="input min-w-0 flex-1" dir="ltr" inputMode="decimal" disabled={unlimited} value={unlimited ? '' : limit.value} onChange={(e) => onChange({ ...limit, value: e.target.value })} />
            {children}
          </div>
        )}
      </Field>
      <label className="mt-1.5 flex items-center gap-2 text-xs text-ink-600">
        <input type="checkbox" className="accent-brand-600" checked={unlimited} onChange={(e) => onChange({ ...limit, mode: e.target.checked ? 'UNLIMITED' : 'LIMITED' })} /> بدون حد
      </label>
    </div>
  )
}

/** Creates a draft plan. The server has no edit for one, so the form checks everything publishing will need. */
export default function PlanDraftModal({ open, onClose, action }) {
  const [form, setForm] = useState(() => blankPlan())
  const [tried, setTried] = useState(false)
  const errors = planErrors(form)
  const show = (key) => (tried ? errors[key] : undefined)
  const set = (key, map = (v) => v) => (e) => setForm((f) => ({ ...f, [key]: map(e.target.value) }))
  const put = (key) => (value) => setForm((f) => ({ ...f, [key]: value }))
  const toggleType = (key) => setForm((f) => ({
    ...f, eligibleAccountTypes: f.eligibleAccountTypes.includes(key) ? f.eligibleAccountTypes.filter((k) => k !== key) : [...f.eligibleAccountTypes, key],
  }))
  const submit = (e) => {
    e.preventDefault()
    setTried(true)
    if (Object.keys(errors).length === 0) action.run(planRequest(form))
  }
  const fixed = form.pricingMode === 'FIXED'
  return (
    <Modal open={open} onClose={onClose} wide icon={ListPlus} title="خطة جديدة" description="بتتحفظ كمسودة، ومش بتظهر للعملاء غير بعد النشر."
      footer={<><button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button><PendingButton form={FORM_ID} pending={action.pending}>حفظ المسودة</PendingButton></>}>
      <form id={FORM_ID} noValidate onSubmit={submit} className="space-y-4">
        <Notice tone="danger">{action.error}</Notice>
        <Notice tone="warning">الخطة مش بتتعدل بعد الحفظ، فراجع الأرقام كويس.</Notice>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="اسم الخطة" required error={show('name')}>{(p) => <input {...p} className="input" maxLength={255} value={form.name} onChange={set('name')} />}</Field>
          <Field label="طريقة التسعير" required>
            {(p) => <select {...p} className="input" value={form.pricingMode} onChange={set('pricingMode')}><option value="FIXED">سعر شهري ثابت</option><option value="QUOTE">عرض سعر</option></select>}
          </Field>
          <Field label="كود الخطة" required error={show('code')}>{(p) => <input {...p} className="input" dir="ltr" maxLength={64} value={form.code} onChange={set('code', (v) => v.toUpperCase())} placeholder="GROWTH" />}</Field>
          <Field label="مفتاح الرابط" required error={show('publicKey')}>{(p) => <input {...p} className="input" dir="ltr" maxLength={64} value={form.publicKey} onChange={set('publicKey', (v) => v.toLowerCase())} placeholder="growth" />}</Field>
          {fixed && <Field label="السعر الشهري" required error={show('price')}>{(p) => <input {...p} className="input" dir="ltr" inputMode="decimal" value={form.price} onChange={set('price')} />}</Field>}
          <Field label="العملة" required error={show('currency')}>{(p) => <input {...p} className="input" dir="ltr" maxLength={3} value={form.currency} onChange={set('currency', (v) => v.toUpperCase())} />}</Field>
        </div>
        <fieldset>
          <legend className="label">متاحة لمين <span className="text-rose-600" aria-hidden="true">*</span></legend>
          <div className="flex flex-wrap gap-4">
            {APPLICANT_TYPES.map((t) => <label key={t.key} className="flex min-h-[36px] items-center gap-2 text-sm"><input type="checkbox" className="accent-brand-600" checked={form.eligibleAccountTypes.includes(t.key)} onChange={() => toggleType(t.key)} /> {t.label}</label>)}
          </div>
          {show('eligibleAccountTypes') && <p className="field-error" role="alert">{errors.eligibleAccountTypes}</p>}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          {fixed && (
            <>
              <LimitField label="عدد المدرسين" limit={form.teacherSeats} error={show('teacherSeats')} onChange={put('teacherSeats')} />
              <LimitField label="الطلاب النشطون" limit={form.activeStudents} error={show('activeStudents')} onChange={put('activeStudents')} />
              <LimitField label="مساحة التخزين" limit={form.storage} error={show('storage')} onChange={put('storage')}>
                <select aria-label="وحدة التخزين" className="input !w-24 shrink-0" dir="ltr" disabled={form.storage.mode === 'UNLIMITED'} value={form.storage.unit} onChange={(e) => put('storage')({ ...form.storage, unit: e.target.value })}>
                  {Object.keys(STORAGE_UNITS).map((u) => <option key={u}>{u}</option>)}
                </select>
              </LimitField>
              <Field label="رسوم الطالب الإضافي / شهر" required error={show('additionalStudentPrice')}>{(p) => <input {...p} className="input" dir="ltr" inputMode="decimal" value={form.additionalStudentPrice} onChange={set('additionalStudentPrice')} />}</Field>
            </>
          )}
          <Field label="تبدأ من" required error={show('effectiveAt')} hint="الاشتراك في الخطة بيتفتح من التاريخ ده.">{(p) => <input {...p} type="datetime-local" className="input" dir="ltr" value={form.effectiveAt} onChange={set('effectiveAt')} />}</Field>
        </div>
      </form>
    </Modal>
  )
}
