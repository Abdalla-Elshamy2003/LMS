import { useState } from 'react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { Field, Spinner } from '../../components/ui'
import { GRADE_CATEGORIES } from './studentProfile.config'

const EMPTY = { title: '', category: 'QUIZ', score: '', maxScore: '' }

/**
 * Hand-entered grade — a paper quiz, an oral test, a participation mark. The backend publishes a
 * score event rather than writing the row directly, so the average, the ranking and the parent
 * low-score alert all update from this the same way an exam result would.
 */
export default function AddGradeForm({ studentId, onCancel, onSaved }) {
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await api.post('/gradebook/grades', {
        studentId: Number(studentId),
        title: form.title.trim(),
        category: form.category,
        score: Number(form.score),
        maxScore: Number(form.maxScore),
      })
      await onSaved()
    } catch (err) {
      setError(apiErrorMessage(err, 'تعذّر حفظ الدرجة'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mb-5 grid gap-3 rounded-2xl bg-ink-50 p-4 sm:grid-cols-5">
      <Field label="اسم التقييم" required className="sm:col-span-2">
        {(p) => <input {...p} className="input" placeholder="مثال: امتحان الشهر" value={form.title} onChange={set('title')} />}
      </Field>
      <Field label="النوع">
        {(p) => (
          <select {...p} className="input" value={form.category} onChange={set('category')}>
            {GRADE_CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        )}
      </Field>
      <Field label="الدرجة" required>
        {(p) => <input {...p} type="number" inputMode="decimal" step="0.5" min="0" className="input" value={form.score} onChange={set('score')} />}
      </Field>
      <Field label="من" required>
        {(p) => <input {...p} type="number" inputMode="decimal" step="0.5" min="1" className="input" value={form.maxScore} onChange={set('maxScore')} />}
      </Field>
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700 sm:col-span-5">{error}</p>}
      <div className="flex flex-wrap gap-2 sm:col-span-5">
        <button type="submit" disabled={busy} className="btn-primary">
          {busy && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}احفظ الدرجة
        </button>
        <button type="button" onClick={onCancel} className="btn-ghost">إلغاء</button>
      </div>
    </form>
  )
}
