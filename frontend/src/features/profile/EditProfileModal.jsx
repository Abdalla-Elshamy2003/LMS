import { useState } from 'react'
import { Save, UserRoundPen } from 'lucide-react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { Field, Modal, Spinner } from '../../components/ui'
import WeeklySchedulePicker, { parseSchedule, scheduleProblem, scheduleText } from '../../components/WeeklySchedulePicker'

export default function EditProfileModal({ profile, onClose, onSaved }) {
  const [form, setForm] = useState(profile)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // The schedule is picked, not typed. One written by hand before stays as it is until days are picked instead.
  const [when, setWhen] = useState(() => parseSchedule(profile.schedule))
  const legacy = profile.schedule && !parseSchedule(profile.schedule).days.length ? profile.schedule : ''
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const isTeacher = profile.role === 'TEACHER'

  const save = async (e) => {
    e.preventDefault()
    const problem = scheduleProblem(when)
    if (problem) return setError(problem)
    setSaving(true); setError('')
    try {
      const r = await api.put('/users/me', { ...form, schedule: when.days.length ? scheduleText(when) : legacy })
      onSaved(r.data)
    } catch (err) { setError(apiErrorMessage(err, 'تعذّر حفظ الملف')) } finally { setSaving(false) }
  }

  return (
    <Modal open onClose={onClose} title="تعديل الملف الشخصي" icon={UserRoundPen} wide
      footer={(
        <>
          <button type="submit" form="edit-profile-form" className="btn-primary" disabled={saving || !form.fullName?.trim()}>
            {saving ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <Save size={16} aria-hidden="true" />}حفظ التعديلات
          </button>
          <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
        </>
      )}>
      <form id="edit-profile-form" onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الاسم الكامل" required>{(p) => <input {...p} className="input" autoComplete="name" value={form.fullName || ''} onChange={set('fullName')} />}</Field>
          <Field label="رقم الهاتف">{(p) => <input {...p} className="input" type="tel" dir="ltr" autoComplete="tel" value={form.phone || ''} onChange={set('phone')} />}</Field>
        </div>
        <Field label="رابط الصورة الشخصية">{(p) => <input {...p} type="url" dir="ltr" className="input" value={form.photoUrl || ''} onChange={set('photoUrl')} placeholder="https://..." />}</Field>
        {isTeacher && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="المسمى المهني">{(p) => <input {...p} className="input" value={form.title || ''} onChange={set('title')} />}</Field>
              <Field label="التخصصات">{(p) => <input {...p} className="input" value={form.subjects || ''} onChange={set('subjects')} placeholder="كيمياء · علوم" />}</Field>
            </div>
            <div>
              <WeeklySchedulePicker value={when} onChange={setWhen} label="مواعيدك" />
              {legacy && !when.days.length && <p className="field-hint">مواعيدك الحالية: <b>{legacy}</b> — اختار الأيام والساعة عشان تستبدلها.</p>}
            </div>
            <Field label="نبذة احترافية">{(p) => <textarea {...p} rows={4} className="input" value={form.bio || ''} onChange={set('bio')} />}</Field>
          </>
        )}
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}
      </form>
    </Modal>
  )
}
