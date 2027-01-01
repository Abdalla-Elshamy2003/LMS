import { HelpCircle } from 'lucide-react'
import { Modal } from './Modal'
import { Spinner } from './States'

/**
 * Asks before something that cannot be taken back. Stays open while the action runs and shows its error in place,
 * so the caller closes it on success.
 *
 *   <ConfirmDialog open={asking} title="تبعت الحملة؟" confirmLabel="ابعت" pending={send.pending} error={send.error}
 *     onConfirm={send.run} onClose={() => setAsking(false)}>…</ConfirmDialog>
 */
export function ConfirmDialog({
  open, title, children, confirmLabel = 'تأكيد', cancelLabel = 'رجوع', tone = 'brand', icon = HelpCircle,
  pending = false, disabled = false, error, onConfirm, onClose,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} icon={icon} tone={tone} dismissable={!pending}
      footer={(
        <>
          <button type="button" onClick={() => onConfirm()} disabled={pending || disabled} aria-busy={pending || undefined}
            className={tone === 'danger' ? 'btn-danger' : 'btn-primary'}>
            {pending && <Spinner className="h-4 w-4 border-white/40 border-t-white" />}{confirmLabel}
          </button>
          <button type="button" onClick={onClose} disabled={pending} className="btn-ghost">{cancelLabel}</button>
        </>
      )}>
      <div className="space-y-3 text-sm leading-7 text-ink-700">
        {children}
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 font-semibold text-rose-700">{error}</p>}
      </div>
    </Modal>
  )
}
