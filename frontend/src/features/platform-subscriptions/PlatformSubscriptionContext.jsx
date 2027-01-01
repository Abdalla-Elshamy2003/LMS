import { createContext, useContext, useMemo } from 'react'
import { useResource } from '../../hooks/useResource'
import { subscriptionLoadError, toSubscription } from './subscription'
import { usePlatformPlans } from './usePlatformPlans'

/**
 * The owner's platform subscription as the server reports it, shared by the sidebar badge, the courses page, the
 * teacher dashboard and «اشتراكي». With no provider mounted every consumer reads the unavailable state below, and no
 * status is ever inferred on the client. `loaded` tells an answer from "not known".
 */
export const SUBSCRIPTION_UNAVAILABLE = Object.freeze({ subscription: null, plans: { data: null, loading: false, error: null }, loading: false, loaded: false, error: null })

const PlatformSubscriptionContext = createContext(SUBSCRIPTION_UNAVAILABLE)

export function PlatformSubscriptionProvider({ value = SUBSCRIPTION_UNAVAILABLE, children }) {
  return <PlatformSubscriptionContext.Provider value={value}>{children}</PlatformSubscriptionContext.Provider>
}

/** Loads the owner's subscription and the catalogue its plan is read from. `owner` null = not known yet; false loads nothing. */
export function OwnerSubscriptionProvider({ owner, children }) {
  const enabled = owner === true
  const mine = useResource(enabled ? '/me/platform-subscription' : null)
  const plans = usePlatformPlans({ signedIn: true, enabled })
  const value = useMemo(() => (enabled ? {
    subscription: toSubscription(mine.data, plans.data),
    plans,
    loading: mine.loading,
    loaded: mine.data != null,
    error: mine.error && subscriptionLoadError(mine.status),
    reload: mine.reload,
  } : { ...SUBSCRIPTION_UNAVAILABLE, loading: owner === null, notOwner: owner === false }), [enabled, owner, mine, plans])
  return <PlatformSubscriptionProvider value={value}>{children}</PlatformSubscriptionProvider>
}

export const usePlatformSubscription = () => useContext(PlatformSubscriptionContext)

/** What only the owner's own pages need on top of the shared subscription: usage against the plan, and the invoices. */
export function useSubscriptionDetails(enabled) {
  const usage = useResource(enabled ? '/me/platform-subscription/usage' : null)
  const invoices = useResource(enabled ? '/me/platform-subscription/invoices' : null)
  return { usage, invoices }
}
