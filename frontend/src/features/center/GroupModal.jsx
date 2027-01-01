import { useCallback, useId, useState } from 'react'
import { CalendarClock } from 'lucide-react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { SCHOOL_YEARS } from '../../lib/format'
import { Field, Modal } from '../../components/ui'
import { Notice, SubmitButton, TogglePill } from './centerUi'
import { DAYS } from './centerUtils'

export default function GroupModal({ teacher, group, onClose, onSaved }) {
  const daysId = useId()
  const [form, setForm] = useState({
    name: group?.name || '', subject: group?.subject || teacher.subject, grade: group?.grade || '', days: group?.days || [],
    startTime: group?.startTime || '16:00', endTime: group?.endTime || '', room: group?.room || '',
    sessionPrice: group?.sessionPrice ?? '', active: group ? group.active : true,
  })
  const [daysError, setDaysError] = useState('')
  const [priceError, setPriceError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const toggleDay = (d) => setForm({ ...form, days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d] })
  const save = useAction(useCallback((body) => (group?.id ? api.put(`/center/groups/${group.id}`, body) : api.post('/center/groups', body)), [group?.id]))

  const submit = async (e) => {
    e.preventDefault()
    if (!form.days.length) { setDaysError('اختار يوم واحد على الأقل'); return }
    setDaysError('')
    if (form.sessionPrice === '') { setPriceError('اكتب سعر الحصة، أو 0 لو مجانية'); return }
    const res = await save.run({
      ...form, teacherId: teacher.id, sessionPrice: Number(form.sessionPrice), name: form.name.trim() || null, endTime: form.endTime || null,
    })
    if (res) onSaved(group?.id ? 'اتحفظت المجموعة' : 'اتعملت المجموعة — ضيف طلابها')
  }
  const error = daysError || save.error

  return (
    <Modal open onClose={onClose} title={group ? `تعديل مجموعة ${teacher.name}` : `مجموعة جديدة — ${teacher.name}`} icon={CalendarClock} wide
      footer={<SubmitButton form="center-group-form" pending={save.pending} className="w-full sm:w-auto">حفظ المجموعة</SubmitButton>}>
      <form id="center-group-form" onSubmit={submit} className="space-y-4">
        <div role="group" aria-labelledby={daysId}>
          <span id={daysId} className="label">أيام الحصة</span>
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d) => <TogglePill key={d.value} pressed={form.days.includes(d.value)} onClick={() => toggleDay(d.value)}>{d.label}</TogglePill>)}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="من الساعة" required>{(p) => <input {...p} type="time" className="input" value={form.startTime} onChange={set('startTime')} />}</Field>
          <Field label="لحد الساعة">{(p) => <input {...p} type="time" className="input" value={form.endTime} onChange={set('endTime')} />}</Field>
          <Field label="سعر الحصة (ج.م)" error={priceError}>{(p) => <input {...p} type="number" min="0" step="any" inputMode="decimal" className="input" value={form.sessionPrice} onChange={(e) => { setPriceError(''); set('sessionPrice')(e) }} placeholder="50" />}</Field>
          <Field label="القاعة">{(p) => <input {...p} className="input" value={form.room} onChange={set('room')} placeholder="قاعة ١" />}</Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="المادة">{(p) => <input {...p} className="input" value={form.subject} onChange={set('subject')} />}</Field>
          <Field label="السنة الدراسية">
            {(p) => (
              <select {...p} className="input" value={form.grade} onChange={set('grade')}>
                <option value="">—</option>
                {SCHOOL_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            )}
          </Field>
          <Field label="اسم المجموعة (اختياري)">{(p) => <input {...p} className="input" value={form.name} onChange={set('name')} placeholder="بيتكتب لوحده من الأيام" />}</Field>
        </div>
        {group && (
          <div>
            <label className="flex min-h-[44px] items-center gap-3 text-sm font-semibold text-ink-800">
              <input type="checkbox" className="h-5 w-5" checked={form.active} onChange={set('active')} /> المجموعة شغالة
            </label>
            <p className="field-hint">تغيير السعر بيسري من الحصة الجاية — الحصص اللي فاتت بتفضل بسعرها.</p>
          </div>
        )}
        {error && <Notice tone="danger">{error}</Notice>}
      </form>
    </Modal>
  )
}
