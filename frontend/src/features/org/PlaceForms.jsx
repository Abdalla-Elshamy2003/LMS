import { useState } from 'react'
import { Building2, DoorOpen } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import { phoneError } from '../students/studentForm'

function PlaceModal({ id, title, icon, save, onClose, onSubmit, children }) {
  return (
    <Modal open onClose={onClose} title={title} icon={icon}
      footer={(
        <>
          <PendingButton form={id} pending={save.pending}>حفظ</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id={id} noValidate onSubmit={onSubmit} className="space-y-4">{children}<Notice tone="danger">{save.error}</Notice></form>
    </Modal>
  )
}

/** Keeps the form, shows its errors after the first try, and sends only when there are none. */
function usePlaceForm(url, row, initial, problems, toBody, onSaved) {
  const [form, setForm] = useState(initial)
  const [touched, setTouched] = useState(false)
  const save = useAction((body) => (row ? api.put(`${url}/${row.id}`, body) : api.post(url, body)), { onSuccess: onSaved })
  return {
    form, save, errors: touched ? problems(form) : {},
    set: (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })),
    submit: (e) => { e.preventDefault(); setTouched(true); if (!Object.values(problems(form)).some(Boolean)) save.run(toBody(form)) },
  }
}

export function BranchForm({ branch, onClose, onSaved }) {
  const f = usePlaceForm('/org/branches', branch, { name: branch?.name || '', address: branch?.address || '', phone: branch?.phone || '' },
    (v) => ({ name: v.name.trim() ? '' : 'اكتب اسم الفرع', phone: phoneError(v.phone) }), (v) => v, onSaved)
  return (
    <PlaceModal id="branch-form" title={branch ? 'تعديل الفرع' : 'فرع جديد'} icon={Building2} save={f.save} onClose={onClose} onSubmit={f.submit}>
      <Field label="اسم الفرع" required error={f.errors.name}>{(p) => <input {...p} maxLength={80} className="input" value={f.form.name} onChange={f.set('name')} autoComplete="off" />}</Field>
      <Field label="العنوان">{(p) => <input {...p} maxLength={250} className="input" value={f.form.address} onChange={f.set('address')} autoComplete="off" />}</Field>
      <Field label="التليفون" error={f.errors.phone}>{(p) => <input {...p} type="tel" inputMode="tel" dir="ltr" className="input text-start" value={f.form.phone} onChange={f.set('phone')} autoComplete="off" />}</Field>
    </PlaceModal>
  )
}

export function RoomForm({ room, branches, onClose, onSaved }) {
  const f = usePlaceForm('/org/rooms', room, {
    branchId: String(room?.branchId || (branches.length === 1 ? branches[0].id : '')), name: room?.name || '', capacity: room?.capacity ?? 30,
    hasProjector: Boolean(room?.hasProjector), hasAc: Boolean(room?.hasAc),
  }, (v) => ({
    branchId: v.branchId ? '' : 'اختار الفرع', name: v.name.trim() ? '' : 'اكتب اسم القاعة',
    capacity: Number.isInteger(Number(v.capacity)) && Number(v.capacity) >= 1 && Number(v.capacity) <= 5000 ? '' : 'من ١ لـ ٥٠٠٠',
  }), (v) => ({ ...v, branchId: Number(v.branchId), capacity: Number(v.capacity) }), onSaved)
  return (
    <PlaceModal id="room-form" title={room ? 'تعديل القاعة' : 'قاعة جديدة'} icon={DoorOpen} save={f.save} onClose={onClose} onSubmit={f.submit}>
      <Field label="اسم القاعة" required error={f.errors.name}>{(p) => <input {...p} maxLength={80} className="input" value={f.form.name} onChange={f.set('name')} autoComplete="off" />}</Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="الفرع" required error={f.errors.branchId}>
          {(p) => (
            <select {...p} className="input" value={f.form.branchId} onChange={f.set('branchId')}>
              <option value="">اختار الفرع</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          )}
        </Field>
        <Field label="بتساع كام طالب" required error={f.errors.capacity}>{(p) => <input {...p} type="number" inputMode="numeric" min="1" max="5000" className="input" value={f.form.capacity} onChange={f.set('capacity')} />}</Field>
      </div>
      <div className="flex flex-wrap gap-x-6">
        {[['hasProjector', 'فيها بروجيكتور'], ['hasAc', 'فيها تكييف']].map(([key, label]) => (
          <label key={key} className="flex min-h-[44px] items-center gap-2.5 text-sm font-semibold text-ink-800">
            <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={f.form[key]} onChange={f.set(key)} />{label}
          </label>
        ))}
      </div>
    </PlaceModal>
  )
}
