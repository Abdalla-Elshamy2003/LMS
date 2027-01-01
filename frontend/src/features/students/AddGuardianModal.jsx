import { useState } from 'react'
import { UserPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import { BLANK_GUARDIAN, RELATIONS, guardianErrors } from './studentForm'

/** Adds a parent or guardian to a student, with at least one way to reach them. */
export default function AddGuardianModal({ studentId, studentName, onClose, onSaved }) {
  const [form, setForm] = useState(BLANK_GUARDIAN)
  const [touched, setTouched] = useState(false)
  const save = useAction((body) => api.post(`/students/${studentId}/guardians`, body), { onSuccess: onSaved })
  const errors = touched ? guardianErrors(form) : {}
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (!Object.keys(guardianErrors(form)).length) save.run(form)
  }

  return (
    <Modal open onClose={onClose} title={`ولي أمر ${studentName}`} icon={UserPlus} tone="mint"
      footer={(
        <>
          <PendingButton form="guardian-form" pending={save.pending}>إضافة ولي الأمر</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="guardian-form" className="space-y-4" noValidate onSubmit={submit}>
        <Field label="الاسم" required error={errors.fullName}>{(p) => <input {...p} className="input" value={form.fullName} onChange={set('fullName')} autoComplete="off" />}</Field>
        <Field label="صلة القرابة">
          {(p) => <select {...p} className="input" value={form.relation} onChange={set('relation')}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select>}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="التليفون" error={errors.phone} hint="عليه بتوصل تنبيهات الغياب.">
            {(p) => <input {...p} type="tel" inputMode="tel" dir="ltr" className="input text-start" value={form.phone} onChange={set('phone')} placeholder="01xxxxxxxxx" autoComplete="off" />}
          </Field>
          <Field label="الإيميل" error={errors.email}>
            {(p) => <input {...p} type="email" dir="ltr" className="input text-start" value={form.email} onChange={set('email')} autoComplete="off" />}
          </Field>
        </div>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
