import { useState } from 'react'
import ConfirmDialog from './ConfirmDialog'

/**
 * For actions whose page already shows their progress and errors: `const [confirm, dialog] = useConfirm()`, then
 * `confirm({ title, text, label, onConfirm })` and render `{dialog}` once. Closes as soon as it is confirmed.
 */
export function useConfirm() {
  const [asked, setAsked] = useState(null)
  const close = () => setAsked(null)
  const dialog = asked && (
    <ConfirmDialog title={asked.title} confirmLabel={asked.label} tone={asked.tone} onClose={close}
      onConfirm={() => { close(); asked.onConfirm() }}>
      {asked.text && <p>{asked.text}</p>}
    </ConfirmDialog>
  )
  return [setAsked, dialog]
}
