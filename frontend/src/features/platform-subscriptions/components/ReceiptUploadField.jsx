import { Lock, UploadCloud } from 'lucide-react'
import { RECEIPT_ACCEPT, RECEIPT_RULES_LABEL, RECEIPT_UPLOAD } from '../receipt'

// A file dropped on a page with no handler makes the browser open it and leave the form, losing what was typed.
// Cancelling the drop here only prevents that; nothing is read or kept.
const blockDrop = (e) => {
  e.preventDefault()
  e.dataTransfer.dropEffect = 'none'
}

/**
 * The InstaPay receipt dropzone from the design, rendered disabled. There is no secured upload endpoint yet, so no
 * file can be chosen, dropped or kept, and nothing reaches any request. When the endpoint exists, validateReceipt()
 * in receipt.js holds the rules this field will enforce.
 */
export default function ReceiptUploadField({ id = 'receipt-upload' }) {
  const noteId = `${id}-note`
  return (
    <div>
      <label className="label" htmlFor={id}>إيصال الدفع</label>
      <div onDragOver={blockDrop} onDrop={blockDrop} aria-disabled="true"
        className="flex cursor-not-allowed flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-ink-200 bg-ink-50 px-4 py-6 text-center">
        <UploadCloud size={26} className="text-ink-300" aria-hidden="true" />
        <p className="text-sm font-bold text-ink-500">اسحب الإيصال هنا أو اضغط للاختيار</p>
        <p className="text-xs text-ink-400">{RECEIPT_RULES_LABEL}</p>
        <input id={id} type="file" accept={RECEIPT_ACCEPT} disabled={!RECEIPT_UPLOAD.enabled} aria-describedby={noteId} className="sr-only" tabIndex={-1} />
      </div>
      <p id={noteId} role="note" className="mt-2 flex items-start gap-2 rounded-xl bg-ink-100 px-3 py-2 text-xs font-bold leading-5 text-ink-600">
        <Lock size={13} className="mt-0.5 shrink-0" aria-hidden="true" /> {RECEIPT_UPLOAD.unavailableNote}
      </p>
    </div>
  )
}
