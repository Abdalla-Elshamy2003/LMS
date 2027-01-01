import { useState } from 'react'
import { CalendarHeart } from 'lucide-react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { Field, Modal } from '../../../components/ui'
import { Notice, PendingButton } from '../../_shared'
import { EVENT_TYPES, eventBody, eventErrors, eventForm } from './calendarEvents'

/** Add a date to the academy's calendar, or edit `event`. */
export default function EventFormModal({ event, onClose, onSaved }) {
  const [form, setForm] = useState(() => eventForm(event))
  const [touched, setTouched] = useState(false)
  const save = useAction((body) => (event ? api.put(`/calendar/${event.id}`, body) : api.post('/calendar', body)), { onSuccess: onSaved })
  const errors = touched ? eventErrors(form, event) : {}
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (!Object.keys(eventErrors(form, event)).length) save.run(eventBody(form, event))
  }
  return (
    <Modal open onClose={onClose} title={event ? 'تعديل المناسبة' : 'مناسبة جديدة'} icon={CalendarHeart} tone="grape"
      footer={(
        <>
          <PendingButton form="event-form" pending={save.pending}>حفظ</PendingButton>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="event-form" noValidate onSubmit={submit} className="space-y-4">
        <Field label="العنوان" required error={errors.title}>
          {(p) => <input {...p} className="input" value={form.title} onChange={set('title')} placeholder="مثال: اجتماع أولياء الأمور" autoComplete="off" />}
        </Field>
        <Field label="النوع">
          {(p) => (
            <select {...p} className="input" value={form.type} onChange={set('type')}>
              {Object.entries(EVENT_TYPES).map(([key, t]) => <option key={key} value={key}>{t.label}</option>)}
            </select>
          )}
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="اليوم" required error={errors.date}>{(p) => <input {...p} type="date" className="input" value={form.date} onChange={set('date')} />}</Field>
          <Field label="من" required error={errors.startTime}>{(p) => <input {...p} type="time" className="input" value={form.startTime} onChange={set('startTime')} />}</Field>
          <Field label="لحد (اختياري)" error={errors.endTime}>{(p) => <input {...p} type="time" className="input" value={form.endTime} onChange={set('endTime')} />}</Field>
        </div>
        <Notice tone="danger">{save.error}</Notice>
      </form>
    </Modal>
  )
}
