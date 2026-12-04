import { useState } from 'react'
import { ArrowRight, MessageSquarePlus } from 'lucide-react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { Field, Modal, Spinner } from '../../../components/ui'
import { FormError } from '../thread/Thread'

export default function CreateTopicModal({ courses, onClose, onSaved }) {
  const [form, setForm] = useState({ courseId: '', title: '', body: '' })
  const save = useAction(() => api.post('/forum/topics', { ...form, courseId: form.courseId ? Number(form.courseId) : null }), { onSuccess: onSaved })
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const incomplete = form.title.trim().length < 3 || form.body.trim().length < 3

  return (
    <Modal open onClose={onClose} title="موضوع نقاش جديد" icon={MessageSquarePlus} tone="grape" wide
      footer={(
        <>
          <button type="submit" form="create-topic-form" disabled={save.pending || incomplete} className="btn-primary">
            {save.pending ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <ArrowRight size={16} aria-hidden="true" />}نشر الموضوع
          </button>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id="create-topic-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!incomplete) save.run() }}>
        <Field label="المادة (اختياري)">
          {(p) => (
            <select {...p} className="input" value={form.courseId} onChange={set('courseId')}>
              <option value="">موضوع عام لكل المجتمع</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          )}
        </Field>
        <Field label="عنوان الموضوع" required>
          {(p) => <input {...p} className="input" maxLength={160} value={form.title} onChange={set('title')} placeholder="مثال: أفضل طريقة لمذاكرة الوحدة الثالثة؟" />}
        </Field>
        <Field label="التفاصيل" required>
          {(p) => <textarea {...p} className="input" rows={5} maxLength={4000} value={form.body} onChange={set('body')} placeholder="اشرح سؤالك أو موضوعك بالتفصيل..." />}
        </Field>
        <FormError>{save.error}</FormError>
      </form>
    </Modal>
  )
}
