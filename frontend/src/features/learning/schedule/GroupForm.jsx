import { useState } from 'react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { Field } from '../../../components/ui'
import { Notice, PendingButton } from '../../_shared'

const blank = (group) => ({ name: group?.name || '', schedule: group?.scheduleText || '', roomId: group?.roomId ? String(group.roomId) : '', capacity: group?.capacity || '' })

function problems(form) {
  const errors = {}
  if (!form.name.trim()) errors.name = 'اكتب اسم المجموعة'
  if (form.capacity !== '' && !(Number.isInteger(Number(form.capacity)) && Number(form.capacity) > 0)) errors.capacity = 'رقم صحيح أكبر من صفر'
  return errors
}

/** Add a group to a course, or edit `group`. */
export default function GroupForm({ courseId, group, rooms, onCancel, onSaved }) {
  const [form, setForm] = useState(() => blank(group))
  const [touched, setTouched] = useState(false)
  const save = useAction((body) => (group ? api.put(`/enrollments/groups/${group.id}`, body) : api.post('/enrollments/groups', body)), { onSuccess: onSaved })
  const errors = touched ? problems(form) : {}
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (Object.keys(problems(form)).length) return
    save.run({
      courseId: Number(courseId), name: form.name.trim(), schedule: form.schedule.trim(),
      roomId: form.roomId ? Number(form.roomId) : null, capacity: form.capacity === '' ? null : Number(form.capacity),
    })
  }
  return (
    <form noValidate onSubmit={submit} className="space-y-3 rounded-2xl bg-ink-50 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="اسم المجموعة" required error={errors.name}>{(p) => <input {...p} maxLength={80} className="input" value={form.name} onChange={set('name')} placeholder="مثال: مجموعة السبت ٤ العصر" autoComplete="off" />}</Field>
        <Field label="المواعيد (اختياري)">{(p) => <input {...p} maxLength={120} className="input" value={form.schedule} onChange={set('schedule')} placeholder="السبت والتلات ٤ م" autoComplete="off" />}</Field>
        <Field label="القاعة (اختياري)">
          {(p) => (
            <select {...p} className="input" value={form.roomId} onChange={set('roomId')}>
              <option value="">من غير قاعة</option>
              {(rooms || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          )}
        </Field>
        <Field label="أقصى عدد (اختياري)" error={errors.capacity}>{(p) => <input {...p} type="number" inputMode="numeric" min="1" className="input" value={form.capacity} onChange={set('capacity')} />}</Field>
      </div>
      <Notice tone="danger">{save.error}</Notice>
      <div className="flex flex-wrap gap-2">
        <PendingButton pending={save.pending}>{group ? 'حفظ التعديل' : 'إضافة المجموعة'}</PendingButton>
        <button type="button" onClick={onCancel} className="btn-ghost">إلغاء</button>
      </div>
    </form>
  )
}
