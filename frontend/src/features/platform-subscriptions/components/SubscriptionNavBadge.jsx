import { usePlatformSubscription } from '../PlatformSubscriptionContext'
import { RESTRICTED_STATUSES, subscriptionStatus } from '../subscription'
import { StatusChip } from './ApplicationPrimitives'

/**
 * The small tag beside «اشتراكي» in the sidebar (designs 18 and 19): "فترة سماح", "منتهي" or "موقوف", and only for
 * an explicit restricted status the server sent. Active, legacy and unknown subscriptions show no tag at all.
 */
export default function SubscriptionNavBadge() {
  const { subscription } = usePlatformSubscription()
  const status = subscription?.status
  if (!RESTRICTED_STATUSES.includes(status)) return null
  const s = subscriptionStatus(status)
  return <StatusChip tone={s.tone} className="relative z-10 mr-auto px-2 py-0.5 text-[10px]">{s.label}</StatusChip>
}
