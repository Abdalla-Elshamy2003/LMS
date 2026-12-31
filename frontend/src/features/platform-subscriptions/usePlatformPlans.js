import api, { publicApi } from '../../lib/api'
import { useResource } from '../../hooks/useResource'
import { toPlans } from './plans'

/**
 * The published plan catalogue. Visitors read GET /api/public/platform/plans; an owner inside the app reads
 * GET /api/platform/plans with `signedIn`. Same rows either way, and both clients share the path below their base.
 */
export function usePlatformPlans({ signedIn = false, enabled = true } = {}) {
  return useResource(enabled ? '/platform/plans' : null, { client: signedIn ? api : publicApi, select: toPlans })
}
