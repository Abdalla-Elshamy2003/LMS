import { useState } from 'react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { Field } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'
import { PRIORITIES } from './labels'
import { BLANK_TASK } from './desk.config'

const onlyActive = (assistants) => assistants.filter((a) => a.status === 'ACTIVE')
const idOrNull = (value) => (value ? Number(value) : null)

/** The teacher hands a task to an assistant. Student, course and assignee are optional. */
export default function TaskForm({ onCreated, onCancel }) {
  const [form, setForm] = useState(BLANK_TASK)
  const students = useResource('/students/all', { initial: [] })
  const courses = useResource('/courses', { initial: [] })
  const academy = useResource('/academy-context')
  const assistants = useResource(academy.data?.id ? `/academies/${academy.data.id}/assistants` : null, { initial: [], select: onlyActive })
  const create = useAction((f) => api.post('/assistant/tasks', {
    title: f.title, details: f.details || null, priority: f.priority, dueDate: f.dueDate || null,
    studentId: idOrNull(f.studentId), courseId: idOrNull(f.courseId), assignedTo: idOrNull(f.assignedTo),
  }), { onSuccess: () => { setForm(BLANK_TASK); onCreated() } })

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (e) => { e.preventDefault(); create.run(form) }

  return (
    <form onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
      <h3 className="section-title sm:col-span-2">مهمة جديدة للمساعد</h3>
      <Field label="عنوان المهمة" required className="sm:col-span-2">
        {(p) => <input {...p} maxLength={150} className="input" value={form.title} onChange={set('title')} placeholder="مثال: اتصل بأولياء أمور الغايبين" />}
      </Field>
      <Field label="تفاصيل (اختياري)" className="sm:col-span-2">
        {(p) => <textarea {...p} rows={2} maxLength={1500} className="input resize-y" value={form.details} onChange={set('details')} />}
      </Field>
      <Field label="الأولوية">
        {(p) => (
          <select {...p} className="input" value={form.priority} onChange={set('priority')}>
            {Object.entries(PRIORITIES).map(([key, v]) => <option key={key} value={key}>{v.label}</option>)}
          </select>
        )}
      </Field>
      <Field label="الموعد النهائي (اختياري)">
        {(p) => <input {...p} type="date" className="input" value={form.dueDate} onChange={set('dueDate')} />}
      </Field>
      <Field label="الطالب (اختياري)">
        {(p) => (
          <select {...p} className="input" value={form.studentId} onChange={set('studentId')}>
            <option value="">—</option>
            {(students.data || []).map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
          </select>
        )}
      </Field>
      <Field label="الكورس (اختياري)">
        {(p) => (
          <select {...p} className="input" value={form.courseId} onChange={set('courseId')}>
            <option value="">—</option>
            {(courses.data || []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        )}
      </Field>
      <Field label="تكليف" className="sm:col-span-2">
        {(p) => (
          <select {...p} className="input" value={form.assignedTo} onChange={set('assignedTo')}>
            <option value="">أي مساعد (الأول اللي يستلمها)</option>
            {(assistants.data || []).map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}
          </select>
        )}
      </Field>
      <Notice tone="danger" className="sm:col-span-2">{create.error}</Notice>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={onCancel} className="btn-ghost">إلغاء</button>
        <PendingButton pending={create.pending} disabled={!form.title.trim()}>إضافة المهمة</PendingButton>
      </div>
    </form>
  )
}
