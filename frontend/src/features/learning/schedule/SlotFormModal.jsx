import { useState } from 'react'
import { CalendarPlus, Trash2 } from 'lucide-react'
import api from '../../../lib/api'
import { useAction, useResource } from '../../../hooks/useResource'
import { Field, Modal } from '../../../components/ui'
import { ConfirmDialog, CourseSelect, Notice, PendingButton } from '../../_shared'
import { DAYS, EMPTY_SLOT, MODE_OPTIONS, SLOT_COLORS, slotErrors } from './schedule.config'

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
  const [removing, setRemoving] = useState(false)
  const [touched, setTouched] = useState(false)

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const online = form.deliveryMode === 'ONLINE' || form.deliveryMode === 'HYBRID'
  const errors = touched ? slotErrors(form) : {}
  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (!Object.keys(slotErrors(form)).length) save.run(toBody(form))
  }

  return (
    <Modal open onClose={onClose} title={slot ? 'تعديل الموعد الأسبوعي' : 'إضافة موعد أسبوعي'} icon={CalendarPlus} tone="mint" wide
      footer={(
        <>
          <PendingButton form="slot-form" pending={save.pending}>حفظ الموعد</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
          {slot && <button type="button" disabled={save.pending} onClick={() => { remove.clearError(); setRemoving(true) }} className="btn-ghost ms-auto text-rose-700"><Trash2 size={16} aria-hidden="true" /> حذف</button>}
        </>
      )}>
      <form id="slot-form" className="space-y-4" noValidate onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            {/* A group belongs to one course, so another course starts without one. */}
            <CourseSelect courses={courses.data} value={form.courseId} allLabel="اختار الكورس" aria-invalid={errors.courseId ? true : undefined}
              onChange={(courseId) => setForm((f) => ({ ...f, courseId, groupId: '' }))} />
            {errors.courseId && <p className="field-error" role="alert">{errors.courseId}</p>}
          </div>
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
          <Field label="من" error={errors.startTime}>{(p) => <input {...p} type="time" className="input" value={form.startTime} onChange={set('startTime')} />}</Field>
          <Field label="إلى" error={errors.endTime}>{(p) => <input {...p} type="time" className="input" value={form.endTime} onChange={set('endTime')} />}</Field>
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
          <Field label="رابط الحصة" error={errors.meetingUrl}>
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
        <Notice tone="danger">{save.error}</Notice>
      </form>
      {removing && (
        <ConfirmDialog title="تمسح الموعد الأسبوعي ده؟" confirmLabel="امسح الموعد" pending={remove.pending} error={remove.error}
          onConfirm={() => remove.run()} onClose={() => setRemoving(false)}>
          <p>هيتشال من جدول الطلاب. الحصص اللي اتسجل فيها حضور قبل كده مش هتتأثر.</p>
        </ConfirmDialog>
      )}
    </Modal>
  )
}
