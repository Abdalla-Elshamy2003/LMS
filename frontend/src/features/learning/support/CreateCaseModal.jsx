import { useState } from 'react'
import { LifeBuoy, Send } from 'lucide-react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { Field, Modal, Spinner } from '../../../components/ui'
import { FormError } from '../thread/Thread'
import { CATEGORY, DESTINATIONS, PRIORITY } from './support.config'

const MAX_MESSAGE = 4000
const options = (map) => Object.entries(map).map(([value, label]) => <option key={value} value={value}>{label}</option>)

export default function CreateCaseModal({ context, role, onClose, onSaved }) {
  const [form, setForm] = useState({
    studentId: context.students.length === 1 ? context.students[0].id : '', courseId: '',
    destination: 'ADMIN', category: 'ACADEMIC', priority: 'NORMAL', subject: '', message: '',
  })
  const save = useAction(() => api.post('/support', {
    ...form,
    studentId: form.studentId ? Number(form.studentId) : null,
    courseId: form.courseId ? Number(form.courseId) : null,
  }), { onSuccess: onSaved })

  const toTeacher = form.destination === 'TEACHER'
  const courses = context.courses.filter((c) => !form.studentId || c.studentId === Number(form.studentId))
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value, ...(key === 'studentId' ? { courseId: '' } : {}) }))
  const incomplete = form.subject.trim().length < 3 || form.message.trim().length < 3 || (toTeacher && !form.courseId)

  return (
    <Modal open onClose={onClose} title="طلب تواصل جديد" wide>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!incomplete) save.run() }}>
        <p className="flex items-start gap-2 rounded-xl bg-brand-50 p-4 text-sm leading-7 text-brand-800">
          <LifeBuoy size={18} className="mt-1 shrink-0" aria-hidden="true" />
          اختار الإدارة للاستفسارات العامة والشكاوى، أو مدرس المادة لسؤال دراسي مباشر.
        </p>
        {role === 'PARENT' && (
          <Field label="الطالب">
            {(p) => (
              <select {...p} className="input" value={form.studentId} onChange={set('studentId')}>
                <option value="">طلب عام بدون تحديد طالب</option>
                {context.students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.code}</option>)}
              </select>
            )}
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="جهة التواصل">{(p) => <select {...p} className="input" value={form.destination} onChange={set('destination')}>{options(DESTINATIONS)}</select>}</Field>
          <Field label="نوع الطلب">{(p) => <select {...p} className="input" value={form.category} onChange={set('category')}>{options(CATEGORY)}</select>}</Field>
        </div>
        {(toTeacher || form.studentId) && (
          <Field label="المادة" required={toTeacher}>
            {(p) => (
              <select {...p} className="input" value={form.courseId} onChange={set('courseId')}>
                <option value="">{toTeacher ? 'اختر المادة والمدرس' : 'طلب عام للطالب'}</option>
                {courses.map((c) => <option key={`${c.studentId}-${c.id}`} value={c.id}>{c.subject || c.title} · {c.teacherName || 'بدون مدرس'}</option>)}
              </select>
            )}
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <Field label="عنوان الطلب" required>
            {(p) => <input {...p} className="input" maxLength={160} value={form.subject} onChange={set('subject')} placeholder="مثال: استفسار عن واجب الفصل الثاني" />}
          </Field>
          <Field label="الأولوية">{(p) => <select {...p} className="input" value={form.priority} onChange={set('priority')}>{options(PRIORITY)}</select>}</Field>
        </div>
        <Field label="التفاصيل" required hint={`${form.message.length}/${MAX_MESSAGE}`}>
          {(p) => <textarea {...p} className="input" rows={5} maxLength={MAX_MESSAGE} value={form.message} onChange={set('message')} placeholder="اكتب كل التفاصيل التي تساعد المسؤول على الرد بسرعة..." />}
        </Field>
        <FormError>{save.error}</FormError>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
          <button type="submit" disabled={save.pending || incomplete} className="btn-primary">
            {save.pending ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <Send size={16} aria-hidden="true" />}إرسال الطلب
          </button>
        </div>
      </form>
    </Modal>
  )
}
