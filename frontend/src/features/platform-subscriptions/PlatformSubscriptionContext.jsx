import { createContext, useContext } from 'react'

/**
 * The owner's platform subscription as the server reports it, shared by the sidebar badge, the courses page, the
 * teacher dashboard and «اشتراكي». No endpoint exists yet, so nothing is loaded here: with no provider mounted every
 * consumer reads the unavailable state below, and no status (not even LEGACY) is ever inferred on the client.
 * Integration will mount the provider in Layout and load GET /api/me/platform-subscription, its usage and its
 * invoices into `value` (see MY_SUBSCRIPTION_REQUIREMENTS.md and AGREED_RULES_REQUIREMENTS.md).
 */
export const SUBSCRIPTION_UNAVAILABLE = Object.freeze({ subscription: null, usage: null, invoices: null, loading: false, error: null })

const PlatformSubscriptionContext = createContext(SUBSCRIPTION_UNAVAILABLE)

export function PlatformSubscriptionProvider({ value = SUBSCRIPTION_UNAVAILABLE, children }) {
  return <PlatformSubscriptionContext.Provider value={value}>{children}</PlatformSubscriptionContext.Provider>
}

export const usePlatformSubscription = () => useContext(PlatformSubscriptionContext)
