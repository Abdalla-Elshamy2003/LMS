import { useState } from 'react'
import api from '../../lib/api'
import { apiErrorMessage } from '../../lib/apiError'
import { FolderPlus, FilePlus2, Trash2 } from 'lucide-react'
import { Field, Modal } from '../../components/ui'
import { toLocalInput } from '../../lib/csv'

/** Runs one save at a time and keeps its error message; `fallback` is shown when the server gives none. */
function useSave(fallback) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const run = async (fn) => {
    setSaving(true); setError('')
    try { await fn() } catch (e) { setError(apiErrorMessage(e, fallback)) } finally { setSaving(false) }
  }
  return { saving, error, run }
}

/** Save and cancel, for a modal's footer. */
function FormActions({ onClose, onSave, disabled, saving }) {
  return (
    <>
      <button type="button" onClick={onSave} disabled={disabled || saving} className="btn-primary">{saving ? 'جارٍ الحفظ…' : 'حفظ'}</button>
      <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
    </>
  )
}

const FormError = ({ children }) => children ? <p role="alert" className="field-error text-sm">{children}</p> : null

function UnitForm({ heading, initial = '', placeholder, fallback, canSave, onSubmit, onClose }) {
  const [title, setTitle] = useState(initial)
  const { saving, error, run } = useSave(fallback)
  return (
    <Modal open onClose={onClose} title={heading} icon={FolderPlus}
      footer={<FormActions onClose={onClose} saving={saving} disabled={!canSave(title)} onSave={() => run(() => onSubmit(title.trim()))} />}>
      <div className="space-y-4">
        <Field label="اسم الوحدة">{(p) => <input {...p} className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={placeholder} />}</Field>
        <FormError>{error}</FormError>
      </div>
    </Modal>
  )
}

export function AddModule({ courseId, onClose, onSaved }) {
  return <UnitForm heading="وحدة جديدة" placeholder="مثال: الجبر" fallback="تعذّر حفظ الوحدة" canSave={(t) => !!t} onClose={onClose}
    onSubmit={async (title) => { await api.post(`/courses/${courseId}/modules`, { title }); onSaved() }} />
}

export function EditModule({ module, onClose, onSaved }) {
  return <UnitForm heading="تعديل الوحدة" initial={module.title} fallback="تعذّر حفظ التعديل" canSave={(t) => !!t.trim()} onClose={onClose}
    onSubmit={async (title) => { await api.put(`/courses/modules/${module.id}`, { title }); onSaved() }} />
}

function LessonForm({ heading, initial, placeholder, fallback, canSave, onSubmit, onClose }) {
  const [form, setForm] = useState(initial)
  const { saving, error, run } = useSave(fallback)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const body = () => ({ ...form, releaseAt: form.releaseAt ? new Date(form.releaseAt).toISOString() : null, title: form.title.trim(), durationMin: Math.max(0, Number(form.durationMin)) })
  return (
    <Modal open onClose={onClose} title={heading} icon={FilePlus2}
      footer={<FormActions onClose={onClose} saving={saving} disabled={!canSave(form.title)} onSave={() => run(() => onSubmit(body()))} />}>
      <div className="space-y-4">
        <Field label="عنوان الدرس">{(p) => <input {...p} className="input" value={form.title} onChange={set('title')} placeholder={placeholder} />}</Field>
        <Field label="المدة (دقيقة)">{(p) => <input {...p} type="number" inputMode="numeric" className="input" value={form.durationMin} onChange={set('durationMin')} />}</Field>
        <Field label="يتفتح للطلاب في (اختياري)" hint={form.releaseAt && new Date(form.releaseAt) > new Date()
          ? 'الدرس هيفضل مخفي لحد الميعاد ده، والطلاب هيوصلهم إشعار لما يتفتح.' : 'سيبه فاضي والدرس يظهر للطلاب على طول. بتوقيت جهازك.'}>
          {(p) => <input {...p} type="datetime-local" className="input" value={form.releaseAt} onChange={set('releaseAt')} />}</Field>
        <Field label="شرح الدرس">{(p) => <textarea {...p} className="input" rows={4} value={form.contentText} onChange={set('contentText')} />}</Field>
        <FormError>{error}</FormError>
      </div>
    </Modal>
  )
}

export function AddLesson({ moduleId, onClose, onSaved }) {
  return <LessonForm heading="درس جديد" placeholder="الدرس الأول: المعادلات" fallback="تعذّر حفظ الدرس" canSave={(t) => !!t.trim()} onClose={onClose}
    initial={{ title: '', durationMin: 60, contentText: '', releaseAt: '' }}
    onSubmit={async (body) => { await api.post(`/courses/modules/${moduleId}/lessons`, body); onSaved() }} />
}

export function EditLesson({ lesson, onClose, onSaved }) {
  return <LessonForm heading="تعديل الدرس" fallback="تعذّر حفظ التعديل" canSave={(t) => !!t.trim()} onClose={onClose}
    initial={{ title: lesson.title, durationMin: lesson.durationMin ?? 0, contentText: lesson.contentText || '', releaseAt: toLocalInput(lesson.releaseAt) }}
    onSubmit={async (body) => { await api.put(`/courses/lessons/${lesson.id}`, body); onSaved() }} />
}

/** Asks before deleting a unit or lesson; `warning` says what else goes with it. */
export function ConfirmDelete({ title, warning, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const go = async () => { setBusy(true); setError(''); try { await onConfirm() } catch (e) { setError(apiErrorMessage(e, 'تعذّر الحذف')); setBusy(false) } }
  return (
    <Modal open onClose={onClose} title={title} icon={Trash2} tone="danger"
      footer={(
        <>
          <button type="button" onClick={go} disabled={busy} className="btn-danger">{busy ? 'جارٍ الحذف…' : 'نعم، احذف'}</button>
          <button type="button" onClick={onClose} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <div className="space-y-4">
        <p className="text-sm leading-7 text-ink-600">{warning}</p>
        <FormError>{error}</FormError>
      </div>
    </Modal>
  )
}
