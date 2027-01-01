import { BookPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import api from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { GRADES } from '../../../lib/format'
import { priceForm, priceProblem, priceValue } from '../../../lib/price'
import { PriceField } from '../../_shared'
import ImageUpload from '../../../components/ImageUpload'
import WeeklySchedulePicker, { emptySchedule, scheduleProblem, scheduleText } from '../../../components/WeeklySchedulePicker'
import { Field, Modal } from '../../../components/ui'

const emptyForm = () => ({ title: '', subject: '', gradeLevel: 'ثانوي', grade: '', ...priceForm(null), teacherId: '', coverUrl: '' })

export default function NewCourseModal({ open, onClose, teachers, onSaved }) {
  const [form, setForm] = useState(emptyForm)
  const [when, setWhen] = useState(emptySchedule)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [priceError, setPriceError] = useState('')
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  // A teacher adding their own course is the only name in the list: pick it for them instead of a blank «اختر».
  const only = teachers?.length === 1 ? String(teachers[0].id) : ''
  useEffect(() => { if (open && only && !form.teacherId) setForm((f) => ({ ...f, teacherId: only })) }, [open, only, form.teacherId])
  // The picked days and hours become the course's schedule line and its weekly slots in «الجدول الدراسي».
  const save = async () => {
    const unpriced = priceProblem(form)
    if (unpriced) return setPriceError(unpriced)
    const problem = scheduleProblem(when, { needEnd: true })
    if (problem) return setError(problem)
    setSaving(true); setError('')
    try {
      const { data } = await api.post('/courses', { ...form, free: undefined, schedule: scheduleText(when), price: priceValue(form), teacherId: form.teacherId || null })
      const failed = []
      for (const day of when.days) {
        try { await api.post('/schedule', { courseId: data.summary.id, dayOfWeek: day, startTime: when.start, endTime: when.end }) }
        catch (e) { failed.push(apiErrorMessage(e, 'تعذّر إضافة الموعد')) }
      }
      setForm(emptyForm()); setWhen(emptySchedule())
      onSaved(failed.length ? `اتضاف الكورس، بس في موعد ما اتضافش للجدول: ${[...new Set(failed)].join(' — ')}` : '')
    } catch (e) { setError(apiErrorMessage(e, 'تعذّر إضافة الكورس')) }
    finally { setSaving(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="إضافة كورس جديد" icon={BookPlus} wide
      footer={(
        <>
          <button type="button" onClick={save} disabled={saving || !form.title} className="btn-primary">{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <div className="space-y-4">
        <Field label="عنوان الكورس" required>{(p) => <input {...p} className="input" value={form.title} onChange={set('title')} placeholder="مثال: الرياضيات — الصف الثالث الثانوي" />}</Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="المادة">{(p) => <input {...p} className="input" value={form.subject} onChange={set('subject')} placeholder="رياضيات" />}</Field>
          <Field label="السنة الدراسية">{(p) => (
            <select {...p} className="input" value={form.grade} onChange={set('grade')}>
              <option value="">— اختر —</option>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          )}</Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="المدرس">{(p) => (
            <select {...p} className="input" value={form.teacherId} onChange={set('teacherId')}>
              <option value="">— اختر مدرساً —</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
          )}</Field>
          <PriceField value={form} error={priceError} onChange={(price) => { setPriceError(''); setForm((f) => ({ ...f, ...price })) }} />
        </div>
        <WeeklySchedulePicker value={when} onChange={setWhen} needEnd label="مواعيد الحصص (اختياري)" />
        <div><p className="label">صورة الكورس (اختياري)</p><ImageUpload value={form.coverUrl} label="رفع صورة الكورس" onChange={(url) => setForm((f) => ({ ...f, coverUrl: url }))} /></div>
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
      </div>
    </Modal>
  )
}
