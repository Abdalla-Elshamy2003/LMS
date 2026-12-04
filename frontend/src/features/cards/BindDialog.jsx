import { useEffect, useId, useRef, useState } from 'react'
import { Link2 } from 'lucide-react'
import { Modal } from '../../components/ui'
import { Notice, PendingButton } from '../_shared'

/**
 * The reader types the UID and presses Enter, exactly like the door station — so this is a plain
 * focused input, not a device integration. The input takes the focus as soon as the dialog opens
 * (after the dialog's own focus handling), so the card can be swiped right away.
 */
export default function BindDialog({ student, busy, error, onCancel, onBind }) {
  const [uid, setUid] = useState('')
  const inputRef = useRef(null)
  const formId = useId()
  useEffect(() => { inputRef.current?.focus() }, [])

  return (
    <Modal open onClose={onCancel} title={`اربط كارت لـ ${student.fullName}`} icon={Link2}
      description="مرّر الكارت الفاضي على القارئ دلوقتي. الكود هيتكتب لوحده."
      footer={(
        <>
          <PendingButton form={formId} pending={busy} disabled={uid.trim().length < 4} icon={Link2}>اربط</PendingButton>
          <button type="button" onClick={onCancel} className="btn-ghost">إلغاء</button>
        </>
      )}>
      <form id={formId} onSubmit={(e) => { e.preventDefault(); onBind(student.id, uid) }} className="space-y-4">
        <input
          ref={inputRef}
          dir="ltr"
          className="input text-center tracking-widest"
          placeholder="UID الكارت"
          aria-label="UID الكارت"
          autoComplete="off"
          value={uid}
          onChange={(e) => setUid(e.target.value)}
        />
        <Notice tone="danger">{error}</Notice>
      </form>
    </Modal>
  )
}
