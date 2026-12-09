import { UNAVAILABLE } from '../applications'
import { invoiceState } from '../subscription'
import { StatusChip, Unavailable } from './ApplicationPrimitives'

/**
 * A platform invoice's payment-verification state, as the server sent it. An unknown or missing state is never
 * guessed: it reads "غير متاح", as a neutral chip (default) or as plain text inside dense tables (`fallback="text"`).
 */
export default function InvoiceStateBadge({ state, fallback = 'chip' }) {
  const s = invoiceState(state)
  if (s) return <StatusChip tone={s.tone}>{s.label}</StatusChip>
  return fallback === 'text' ? <Unavailable /> : <StatusChip>{UNAVAILABLE}</StatusChip>
}
