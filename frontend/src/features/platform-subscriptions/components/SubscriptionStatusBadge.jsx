import { UNAVAILABLE } from '../applications'
import { subscriptionStatus } from '../subscription'
import { StatusChip } from './ApplicationPrimitives'

/** A subscription status as the server sent it; a missing or unknown status says so instead of guessing. */
export default function SubscriptionStatusBadge({ status }) {
  const s = subscriptionStatus(status)
  return s ? <StatusChip tone={s.tone}>{s.label}</StatusChip> : <StatusChip>الحالة {UNAVAILABLE}</StatusChip>
}
