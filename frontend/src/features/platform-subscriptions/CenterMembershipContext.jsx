import { createContext, useContext } from 'react'

/**
 * A teacher's center memberships and the pending requests addressed to them (design 24), as the server reports
 * them. No endpoint exists yet, so nothing is loaded: with no provider mounted the dashboard reads the unavailable
 * state below and shows no request. Integration will mount the provider and load the teacher's own requests and
 * memberships into `value` (see AGREED_RULES_REQUIREMENTS.md); the server scopes both to the signed-in teacher.
 */
export const MEMBERSHIPS_UNAVAILABLE = Object.freeze({ invitations: null, memberships: null, loading: false, error: null })

const CenterMembershipContext = createContext(MEMBERSHIPS_UNAVAILABLE)

export function CenterMembershipProvider({ value = MEMBERSHIPS_UNAVAILABLE, children }) {
  return <CenterMembershipContext.Provider value={value}>{children}</CenterMembershipContext.Provider>
}

export const useCenterMemberships = () => useContext(CenterMembershipContext)
