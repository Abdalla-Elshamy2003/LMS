import { AlertTriangle } from 'lucide-react'
import { Modal } from '../../components/ui'
import { Notice, PendingButton } from './Feedback'

/**
 * Asks before something that cannot be undone. Stays open while `pending` and shows `error` in place, so a failure is
 * never hidden behind a closed dialog.
 *
 *   {removing && <ConfirmDialog title="تمسح القاعة؟" confirmLabel="امسح" onConfirm={…} onClose={…} pending={…} error={…}>…</ConfirmDialog>}
 */
export default function ConfirmDialog({ title, children, confirmLabel = 'تأكيد', cancelLabel = 'رجوع', tone = 'danger', icon = AlertTriangle, pending = false, disabled = false, error, onConfirm, onClose }) {
  return (
    <Modal open onClose={pending ? undefined : onClose} dismissable={!pending} title={title} icon={icon} tone={tone}
      footer={(
        <>
          <PendingButton type="button" pending={pending} disabled={disabled} className={tone === 'danger' ? 'btn-danger' : 'btn-primary'} onClick={onConfirm}>{confirmLabel}</PendingButton>
          <button type="button" disabled={pending} onClick={onClose} className="btn-ghost">{cancelLabel}</button>
        </>
      )}>
      <div className="space-y-3 text-sm leading-relaxed text-ink-700">
        {children}
        <Notice tone="danger">{error}</Notice>
      </div>
    </Modal>
  )
}
