import { useState } from 'react'
import { CalendarPlus } from 'lucide-react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { CourseSelect, Notice, PendingButton } from '../_shared'
import { sessionBody, sessionErrors, sessionForm, shiftTime } from './sessionForm'

/** Add a class session, or edit `session`. Everything but the course is already filled in. */
export default function SessionFormModal({ session, courses, onClose, onSaved }) {
  const [form, setForm] = useState(() => sessionForm(session))
  const [touched, setTouched] = useState(false)
  const rooms = useResource('/org/rooms', { initial: [] })
  const groups = useResource(form.courseId ? `/enrollments/course/${form.courseId}/groups` : null, { initial: [] })
  const save = useAction((body) => (session ? api.put(`/attendance/sessions/${session.id}`, body) : api.post('/attendance/sessions', body)), { onSuccess: onSaved })

  const errors = touched ? sessionErrors(form) : {}
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  // Moving the start keeps the length of the class.
  const setStart = (e) => setForm((f) => {
    const length = f.startTime && f.endTime > f.startTime ? (new Date(`2000-01-01T${f.endTime}`) - new Date(`2000-01-01T${f.startTime}`)) / 60000 : 90
    return { ...f, startTime: e.target.value, endTime: e.target.value ? shiftTime(e.target.value, length) : f.endTime }
  })
  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (!Object.keys(sessionErrors(form)).length) save.run(sessionBody(form))
  }

  return (
    <Modal open onClose={onClose} title={session ? 'تعديل الحصة' : 'حصة جديدة'} icon={CalendarPlus} tone="mint"
      footer={(
        <>
          <PendingButton form="session-form" pending={save.pending}>{session ? 'حفظ التعديل' : 'إضافة الحصة'}</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="session-form" onSubmit={submit} noValidate className="space-y-4">
        <div>
          <CourseSelect courses={courses} value={form.courseId} allLabel="اختار الكورس" aria-invalid={errors.courseId ? true : undefined}
            onChange={(courseId) => setForm((f) => ({ ...f, courseId, groupId: '' }))} />
          {errors.courseId && <p className="field-error" role="alert">{errors.courseId}</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="اليوم" required error={errors.date}>{(p) => <input {...p} type="date" className="input" value={form.date} onChange={set('date')} />}</Field>
          <Field label="من" required error={errors.startTime}>{(p) => <input {...p} type="time" className="input" value={form.startTime} onChange={setStart} />}</Field>
          <Field label="لحد" required error={errors.endTime}>{(p) => <input {...p} type="time" className="input" value={form.endTime} onChange={set('endTime')} />}</Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="المجموعة (اختياري)" hint={groups.data?.length ? 'لو اخترت مجموعة، الكشف هيبقى طلابها بس.' : undefined}>
            {(p) => (
              <select {...p} className="input" value={form.groupId} onChange={set('groupId')} disabled={!groups.data?.length}>
                <option value="">كل طلاب الكورس</option>
                {(groups.data || []).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            )}
          </Field>
          <Field label="القاعة (اختياري)">
            {(p) => (
              <select {...p} className="input" value={form.roomId} onChange={set('roomId')} disabled={!rooms.data?.length}>
                <option value="">من غير قاعة</option>
                {(rooms.data || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            )}
          </Field>
        </div>
        <Field label="عنوان الحصة (اختياري)" error={errors.title}>
          {(p) => <input {...p} className="input" value={form.title} onChange={set('title')} placeholder="مثال: مراجعة الباب الأول" autoComplete="off" />}
        </Field>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
