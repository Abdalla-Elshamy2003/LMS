import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import { Field, Modal } from '../../../components/ui'
import { DAYS, EMPTY_SLOT, MODE_OPTIONS, SLOT_COLORS } from './schedule.config'

const toBody = (form) => ({
  ...form,
  courseId: Number(form.courseId),
  groupId: form.groupId ? Number(form.groupId) : null,
  roomId: form.roomId ? Number(form.roomId) : null,
  teacherId: form.teacherId || null,
  dayOfWeek: Number(form.dayOfWeek),
})

/** Add or edit one weekly slot. `slot` is null when adding. */
export default function SlotFormModal({ slot, onClose, onSaved }) {
  const [form, setForm] = useState(slot || EMPTY_SLOT)
  const courses = useResource('/learning', { initial: [], select: (rows) => rows.map((x) => x.summary) })
  const rooms = useResource('/org/rooms', { initial: [] })
  const groupsRes = useResource(form.courseId ? `/enrollments/course/${form.courseId}/groups` : null, { initial: [] })
  const groups = groupsRes.loading || groupsRes.error ? [] : groupsRes.data || []

  const save = useAction((body) => (slot ? api.put(`/schedule/${slot.id}`, body) : api.post('/schedule', body)), { onSuccess: onSaved })
  const remove = useAction(() => api.delete(`/schedule/${slot.id}`), { onSuccess: onSaved })
  const pending = save.pending || remove.pending
  const error = save.error || remove.error

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const confirmRemove = () => { if (window.confirm('حذف هذا الموعد الأسبوعي؟')) remove.run() }
  const online = form.deliveryMode === 'ONLINE' || form.deliveryMode === 'HYBRID'

  return (
    <Modal open onClose={onClose} title={slot ? 'تعديل الموعد الأسبوعي' : 'إضافة موعد أسبوعي'} wide>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (form.courseId) save.run(toBody(form)) }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الكورس / المادة" required>
            {(p) => (
              <select {...p} className="input" value={form.courseId} onChange={set('courseId')}>
                <option value="">اختر الكورس</option>
                {(courses.data || []).map((c) => <option key={c.id} value={c.id}>{c.subject} — {c.title}</option>)}
              </select>
            )}
          </Field>
          <Field label="المجموعة">
            {(p) => (
              <select {...p} className="input" value={form.groupId || ''} onChange={set('groupId')}>
                <option value="">كل طلاب الكورس</option>
                {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            )}
          </Field>
        </div>
        <Field label="عنوان الحصة">
          {(p) => <input {...p} className="input" value={form.title || ''} onChange={set('title')} placeholder="شرح ومراجعة الفصل الأول" />}
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="اليوم">
            {(p) => (
              <select {...p} className="input" value={form.dayOfWeek} onChange={set('dayOfWeek')}>
                {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
            )}
          </Field>
          <Field label="من">{(p) => <input {...p} type="time" className="input" value={form.startTime} onChange={set('startTime')} />}</Field>
          <Field label="إلى">{(p) => <input {...p} type="time" className="input" value={form.endTime} onChange={set('endTime')} />}</Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="طريقة الحضور">
            {(p) => (
              <select {...p} className="input" value={form.deliveryMode} onChange={set('deliveryMode')}>
                {MODE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            )}
          </Field>
          <Field label="القاعة">
            {(p) => (
              <select {...p} className="input" value={form.roomId || ''} onChange={set('roomId')}>
                <option value="">بدون قاعة</option>
                {(rooms.data || []).map((r) => <option key={r.id} value={r.id}>{r.name} · سعة {r.capacity}</option>)}
              </select>
            )}
          </Field>
        </div>
        {online && (
          <Field label="رابط الحصة">
            {(p) => <input {...p} type="url" dir="ltr" className="input" value={form.meetingUrl || ''} onChange={set('meetingUrl')} placeholder="https://meet.google.com/..." />}
          </Field>
        )}
        <fieldset>
          <legend className="label">لون المادة</legend>
          <div className="flex flex-wrap gap-2">
            {SLOT_COLORS.map((c) => (
              <button key={c.value} type="button" aria-label={`اللون ${c.label}`} aria-pressed={form.color === c.value}
                onClick={() => setForm((f) => ({ ...f, color: c.value }))}
                className={`h-11 w-11 rounded-full border-4 border-white transition ${form.color === c.value ? 'ring-2 ring-ink-900' : 'ring-1 ring-ink-200'}`}
                style={{ background: c.value }} />
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
        <div className="flex flex-wrap justify-between gap-3 pt-2">
          <div>
            {slot && <button type="button" disabled={pending} onClick={confirmRemove} className="btn-ghost text-rose-700"><Trash2 size={16} aria-hidden="true" /> حذف</button>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
            <button type="submit" disabled={pending || !form.courseId} className="btn-primary">{save.pending ? 'جارٍ الحفظ...' : 'حفظ الموعد'}</button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
