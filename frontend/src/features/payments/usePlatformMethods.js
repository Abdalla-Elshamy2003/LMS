import { useResource } from '../../hooks/useResource'

/**
 * The ways to pay the platform that are on right now (Fawry only once the gateway has its keys).
 * `null` while loading; an empty list when none is on or the list could not be loaded.
 */
export function usePlatformMethods() {
  const { data, error } = useResource('/public/payment-methods')
  return error ? [] : data
}
