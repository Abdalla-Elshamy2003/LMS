import { useState } from 'react'
import api from '../../lib/api'
import { useAction } from '../../hooks/useResource'
import { Field } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import { gradeErrors } from '../students/studentForm'
import { GRADE_CATEGORIES } from './studentProfile.config'

const EMPTY = { title: '', category: 'QUIZ', score: '', maxScore: '' }

/**
 * Hand-entered grade — a paper quiz, an oral test, a participation mark. The backend publishes a
 * score event rather than writing the row directly, so the average, the ranking and the parent
 * low-score alert all update from this the same way an exam result would.
 */
export default function AddGradeForm({ studentId, onCancel, onSaved }) {
  const [form, setForm] = useState(EMPTY)
  const [touched, setTouched] = useState(false)
  const save = useAction((body) => api.post('/gradebook/grades', body), { onSuccess: onSaved, fallback: 'تعذّر حفظ الدرجة' })
  const errors = touched ? gradeErrors(form) : {}
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (Object.keys(gradeErrors(form)).length) return
    save.run({ studentId: Number(studentId), title: form.title.trim(), category: form.category, score: Number(form.score), maxScore: Number(form.maxScore) })
  }

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-3 sm:grid-cols-5">
      <Field label="اسم التقييم" required error={errors.title} className="sm:col-span-2">
        {(p) => <input {...p} maxLength={150} className="input" placeholder="مثال: امتحان الشهر" value={form.title} onChange={set('title')} />}
      </Field>
      <Field label="النوع">
        {(p) => (
          <select {...p} className="input" value={form.category} onChange={set('category')}>
            {GRADE_CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        )}
      </Field>
      <Field label="الدرجة" required error={errors.score}>
        {(p) => <input {...p} type="number" inputMode="decimal" step="any" min="0" className="input" value={form.score} onChange={set('score')} />}
      </Field>
      <Field label="من" required error={errors.maxScore}>
        {(p) => <input {...p} type="number" inputMode="decimal" step="any" min="0" className="input" value={form.maxScore} onChange={set('maxScore')} />}
      </Field>
      <Notice tone="danger" className="sm:col-span-5">{save.error}</Notice>
      <div className="flex flex-wrap gap-2 sm:col-span-5">
        <PendingButton pending={save.pending}>احفظ الدرجة</PendingButton>
        <button type="button" onClick={onCancel} className="btn-ghost">إلغاء</button>
      </div>
    </form>
  )
}
