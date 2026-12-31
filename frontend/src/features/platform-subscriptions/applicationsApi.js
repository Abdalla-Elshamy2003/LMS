import { publicApi } from '../../lib/api'
import { httpStatus } from '../../lib/apiError'
import { catalogueChanged, submitErrorMessage } from './applicationFlow'

/**
 * Sends a visitor's application. A refusal is rethrown with Arabic wording in the place useAction reads it from, and
 * `catalogueChanged` when the plan list on screen is out of date.
 */
export async function submitApplication(body, requestKey) {
  try {
    return await publicApi.post('/platform/applications', body, { headers: { 'Idempotency-Key': requestKey } })
  } catch (err) {
    const status = httpStatus(err)
    const message = err.response?.data?.message
    throw Object.assign(new Error('application refused'), {
      catalogueChanged: catalogueChanged(status, message),
      response: { status, data: { message: submitErrorMessage(status, message) } },
    })
  }
}

/** A `useResource` client that reads one application with its own token instead of a sign-in. */
export const trackingClient = (accessToken) => ({
  get: (url) => publicApi.get(url, { headers: { Authorization: `Application ${accessToken}` } }),
})
