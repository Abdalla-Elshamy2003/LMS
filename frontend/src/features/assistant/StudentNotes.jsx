import { useState } from 'react'
import { CheckCircle2, NotebookPen, RotateCcw, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import { fmtDateTime } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { EmptyState, ErrorState, Field, Section, SkeletonList, Tag } from '../../components/ui'
import { Notice, PendingButton, useConfirm } from '../_shared'
import { NOTE_KINDS, dayLabel } from './labels'
import { BLANK_NOTE, ROW_BTN } from './desk.config'

function NoteRow({ note, pending, onStatus, onRemove }) {
  const open = note.status === 'OPEN'
  return (
    <li className="flex flex-wrap items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <Tag tone="brand">{NOTE_KINDS[note.kind] || note.kind}</Tag>
          {note.status === 'RESOLVED' && <Tag tone="success">تمت المتابعة</Tag>}
          {note.due && <Tag tone="warning">متابعة مستحقة</Tag>}
          {note.followUpOn && open && !note.due && <Tag>متابعة {dayLabel(note.followUpOn)}</Tag>}
        </p>
        <p className={`mt-1.5 text-sm leading-relaxed ${open ? 'text-ink-800' : 'text-ink-600'}`}>{note.body}</p>
        <p className="mt-0.5 text-xs text-ink-600">{note.authorName} · {fmtDateTime(note.createdAt)}</p>
      </div>
      <div className="flex gap-1.5">
        {open
          ? <button type="button" disabled={pending} onClick={() => onStatus(note, 'RESOLVED')} className={`btn-soft ${ROW_BTN}`}><CheckCircle2 size={15} aria-hidden="true" />تمت</button>
          : <button type="button" disabled={pending} onClick={() => onStatus(note, 'OPEN')} className={`btn-ghost ${ROW_BTN}`}><RotateCcw size={15} aria-hidden="true" />إعادة فتح</button>}
        <button type="button" disabled={pending} onClick={() => onRemove(note)} aria-label="حذف الملاحظة" className="btn-ghost w-11 !px-0 text-rose-700">
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </li>
  )
}

/** Private follow-up notes on one student - visible to the teacher and their assistants, never to the student or parent. */
export default function StudentNotes({ studentId }) {
  const notes = useResource('/assistant/notes', { params: { studentId } })
  const [form, setForm] = useState(BLANK_NOTE)
  const add = useAction((f) => api.post('/assistant/notes', { studentId, kind: f.kind, body: f.body, followUpOn: f.followUpOn || null }),
    { onSuccess: () => { setForm(BLANK_NOTE); notes.reload() } })
  const change = useAction((request) => request(), { onSuccess: notes.reload })

  const [confirm, dialog] = useConfirm()

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const submit = (e) => { e.preventDefault(); add.run(form) }
  const setStatus = (n, status) => change.run(() => api.put(`/assistant/notes/${n.id}/status`, { status }))
  const remove = (n) => confirm({ title: 'تمسح الملاحظة دي؟', text: n.body, label: 'امسح', onConfirm: () => change.run(() => api.delete(`/assistant/notes/${n.id}`)) })
  const list = notes.data

  return (
    <Section description="ملاحظات خاصة بالمدرس والمساعد فقط — لا تظهر للطالب ولا لولي الأمر."
      title={<span className="inline-flex items-center gap-2"><NotebookPen size={18} aria-hidden="true" className="text-brand-600" />متابعة الطالب</span>}>
      <form onSubmit={submit} className="grid gap-3 rounded-xl bg-ink-50 p-4 sm:grid-cols-[180px_1fr_190px_auto] sm:items-end">
        <Field label="النوع">
          {(p) => (
            <select {...p} className="input" value={form.kind} onChange={set('kind')}>
              {Object.entries(NOTE_KINDS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          )}
        </Field>
        <Field label="الملاحظة" required>
          {(p) => <input {...p} maxLength={2000} className="input" placeholder="مثال: كلّمت ولي الأمر واتفقنا على..." value={form.body} onChange={set('body')} />}
        </Field>
        <Field label="تذكير بالمتابعة (اختياري)">
          {(p) => <input {...p} type="date" className="input" value={form.followUpOn} onChange={set('followUpOn')} />}
        </Field>
        <PendingButton pending={add.pending} disabled={!form.body.trim()}>إضافة</PendingButton>
      </form>
      <Notice tone="danger" className="mt-3">{add.error || change.error}</Notice>

      {!list && notes.loading && <div className="mt-4"><SkeletonList rows={2} className="h-14" /></div>}
      {!list && notes.error && <ErrorState message={notes.error} onRetry={notes.reload} />}
      {list?.length === 0 && <EmptyState topic="messages" compact title="لا توجد ملاحظات بعد" />}
      {list?.length > 0 && (
        <ul className="mt-4 divide-y divide-ink-100">
          {list.map((n) => <NoteRow key={n.id} note={n} pending={change.pending} onStatus={setStatus} onRemove={remove} />)}
        </ul>
      )}
      {dialog}
    </Section>
  )
}
