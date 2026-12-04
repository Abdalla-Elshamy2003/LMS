import { useId, useState } from 'react'
import { Link2 } from 'lucide-react'
import { useDialog } from '../../hooks/useDialog'
import { Notice, PendingButton } from '../_shared'

/**
 * The reader types the UID and presses Enter, exactly like the door station — so this is a plain
 * focused input, not a device integration. The input is the first focusable element on purpose:
 * the dialog hands it the focus, so the card can be swiped the moment the dialog opens.
 */
export default function BindDialog({ student, busy, error, onCancel, onBind }) {
  const [uid, setUid] = useState('')
  const dialogRef = useDialog(true, onCancel)
  const titleId = useId(), hintId = useId()
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/50 p-6 print:hidden" onClick={onCancel}>
      <form
        ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onBind(student.id, uid) }}
        className="card w-full max-w-md space-y-4 p-6 shadow-lift outline-none"
      >
        <h3 id={titleId} className="font-display text-xl font-extrabold text-ink-900">اربط كارت لـ {student.fullName}</h3>
        <p id={hintId} className="text-sm leading-relaxed text-ink-600">مرّر الكارت الفاضي على القارئ دلوقتي. الكود هيتكتب لوحده.</p>
        <input
          autoFocus
          dir="ltr"
          className="input text-center tracking-widest"
          placeholder="UID الكارت"
          aria-label="UID الكارت"
          aria-describedby={hintId}
          autoComplete="off"
          value={uid}
          onChange={(e) => setUid(e.target.value)}
        />
        <Notice tone="danger">{error}</Notice>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost">إلغاء</button>
          <PendingButton pending={busy} disabled={uid.trim().length < 4} icon={Link2}>اربط</PendingButton>
        </div>
      </form>
    </div>
  )
}
