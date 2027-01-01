import { useState } from 'react'
import { XCircle } from 'lucide-react'
import { Field, Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'

const MAX = 300

/** Turning something down with a reason someone else will read (a student unless `label` says otherwise). Stays open until it went through. */
export default function ReasonDialog({ title, children, suggestion = '', confirmLabel = 'ارفض وابلّغ الطالب', label = 'السبب (هيوصل للطالب)', missing = 'اكتب السبب عشان الطالب يعرف يعمل إيه', pending, error, onConfirm, onClose }) {
  const [reason, setReason] = useState(suggestion)
  const [problem, setProblem] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (!reason.trim()) { setProblem(missing); return }
    onConfirm(reason.trim())
  }
  return (
    <Modal open onClose={onClose} dismissable={!pending} title={title} icon={XCircle} tone="danger"
      footer={(
        <>
          <PendingButton form="reason-form" pending={pending} className="btn-danger">{confirmLabel}</PendingButton>
          <button type="button" className="btn-ghost" disabled={pending} onClick={onClose}>رجوع</button>
        </>
      )}>
      <form id="reason-form" onSubmit={submit} className="space-y-3 text-sm leading-relaxed text-ink-700" noValidate>
        {children}
        <Field label={label} required error={problem}>
          {(p) => <textarea {...p} rows={3} maxLength={MAX} className="input" value={reason} onChange={(e) => { setReason(e.target.value); setProblem('') }} />}
        </Field>
        <Notice tone="danger">{error}</Notice>
      </form>
    </Modal>
  )
}
