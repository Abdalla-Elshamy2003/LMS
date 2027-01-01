import { useEffect, useState } from 'react'
import { Pencil, Save } from 'lucide-react'
import api from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { GRADES } from '../../../lib/format'
import { priceForm, priceProblem, priceValue } from '../../../lib/price'
import { PriceField } from '../../_shared'
import ImageUpload from '../../../components/ImageUpload'
import { Field, Modal, Spinner } from '../../../components/ui'

const STAGES = ['ابتدائي', 'إعدادي', 'ثانوي']

/** A teacher editing one of their courses from the courses page. */
export default function EditCourseModal({ course, onClose, onSaved }) {
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [missing, setMissing] = useState(false)
  // The list has no descriptions; the course itself does. Until it arrives the field stays null, which the server reads
  // as "leave it", so saving early never wipes what is there.
  const loadDescription = () => {
    setMissing(false)
    const fill = (text) => setForm(f => f && f.description === null ? { ...f, description: text } : f)
    return api.get(`/courses/${course.id}`).then(r => fill(r.data.description || '')).catch(() => setMissing(true))
  }
  useEffect(() => {
    if (!course) { setForm(null); return }
    setError('')
    const s = course
    setForm({ title: s.title || '', subject: s.subject || '', gradeLevel: s.gradeLevel || '', grade: s.grade || '', ...priceForm(s.price),
      discountPercent: s.discountPercent ?? 0, coverUrl: s.coverUrl || '', description: null })
    loadDescription()
  }, [course])
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const save = async (e) => {
    e.preventDefault()
    if (!form.title.trim()) return setError('اكتب اسم الكورس')
    const problem = priceProblem(form)
    if (problem) return setError(problem)
    setBusy(true); setError('')
    try {
      const { data } = await api.put(`/courses/${course.id}`, { ...form, free: undefined, price: priceValue(form), discountPercent: Number(form.discountPercent) || 0 })
      onSaved(data.title)
    } catch (err) { setError(apiErrorMessage(err, 'تعذّر حفظ الكورس')) }
    finally { setBusy(false) }
  }
  return (
    <Modal open={!!course} onClose={onClose} title={`تعديل ${course?.title || 'الكورس'}`} icon={Pencil} wide
      footer={form && (
        <>
          <button type="submit" form="edit-course-form" disabled={busy} className="btn-primary">{busy ? <Spinner className="h-4 w-4" /> : <><Save size={16} aria-hidden="true" /> حفظ</>}</button>
          <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
        </>
      )}>
      {form && (
        <form id="edit-course-form" onSubmit={save} className="space-y-4" noValidate>
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p>}
          <Field label="اسم الكورس" required>{(p) => <input {...p} className="input" value={form.title} onChange={set('title')} maxLength={200} />}</Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="السنة الدراسية">{(p) => (
              <>
                <input {...p} className="input" list="course-edit-years" value={form.grade} onChange={set('grade')} maxLength={80} />
                <datalist id="course-edit-years">{GRADES.map(g => <option key={g} value={g} />)}</datalist>
              </>
            )}</Field>
            <Field label="المرحلة">{(p) => (
              <select {...p} className="input" value={form.gradeLevel} onChange={set('gradeLevel')}>
                <option value="">—</option>{STAGES.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            )}</Field>
            <Field label="المادة">{(p) => <input {...p} className="input" value={form.subject} onChange={set('subject')} maxLength={100} />}</Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <PriceField value={form} onChange={(price) => { setError(''); setForm(f => ({ ...f, ...price })) }} />
            <Field label="الخصم %">{(p) => <input {...p} type="number" inputMode="numeric" min="0" max="100" className="input" value={form.discountPercent} onChange={set('discountPercent')} />}</Field>
          </div>
          <Field label="وصف الكورس" hint={form.description !== null ? undefined : missing ? <>الوصف الحالي ماتحمّلش، ومش هيتغيّر لو حفظت. <button type="button" className="min-h-[44px] font-bold text-brand-700 underline" onClick={loadDescription}>حمّله تاني</button></> : 'جارٍ تحميل الوصف الحالي...'}>{(p) => <textarea {...p} rows={3} className="input" disabled={form.description === null} value={form.description ?? ''} onChange={set('description')} maxLength={5000} />}</Field>
          <div><p className="label">صورة الكورس</p><ImageUpload value={form.coverUrl} label="رفع صورة الكورس" onChange={(url) => setForm(f => ({ ...f, coverUrl: url }))} /></div>
        </form>
      )}
    </Modal>
  )
}
