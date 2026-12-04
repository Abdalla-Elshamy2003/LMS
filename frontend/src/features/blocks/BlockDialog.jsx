import { useEffect, useState } from 'react'
import { Ban } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Field, Modal } from '../../components/ui'
import { PendingButton } from '../_shared'
import { REASON_MAX, blockPreview } from './blocks.config'

/**
 * Asks for the reason and shows the person's message before blocking. `target`: { name, url, message, teacher, note, after }.
 * A failed block is reported through `fail(error, fallback)` and the dialog closes, so the page shows what went wrong.
 */
export default function BlockDialog({ target, onClose, onDone, fail }) {
  const [reason, setReason] = useState('')
  useEffect(() => { if (target) setReason('') }, [target])
  const block = useAction(async (text) => {
    try { await api.put(target.url, { reason: text }); target.after?.(); onDone(`اتحظر ${target.name}`) }
    catch (err) { fail(err, 'تعذّر الحظر'); onClose() }
  })
  const text = reason.trim()
  const submit = (e) => { e.preventDefault(); if (text) block.run(text) }

  return (
    <Modal open={!!target} onClose={onClose} title={`حظر ${target?.name || ''}`} icon={Ban} tone="danger"
      footer={(
        <>
          <PendingButton form="block-form" pending={block.pending} disabled={!text} icon={Ban} className="btn-danger">حظر</PendingButton>
          <button type="button" className="btn-ghost" onClick={onClose}>إلغاء</button>
        </>
      )}>
      <form id="block-form" onSubmit={submit} className="space-y-4">
        {target?.note && <p className="text-sm text-ink-600">{target.note}</p>}
        <Field label="سبب الحظر" required hint={`${fmtNum(reason.length)} / ${fmtNum(REASON_MAX)}`}>
          {(p) => <textarea {...p} rows={3} maxLength={REASON_MAX} className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثلاً: لم يتم سداد اشتراك الشهر" />}
        </Field>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
          <p className="text-xs font-semibold">الرسالة اللي هتظهرله لما يحاول يدخل:</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{blockPreview(target, text || '...')}</p>
        </div>
      </form>
    </Modal>
  )
}
