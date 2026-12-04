import { apiErrorMessage } from '../../lib/apiError'

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const PASSWORD_RULE = 'كلمة المرور يجب أن تكون 10 أحرف على الأقل وتحتوي على حروف وأرقام'
export const PASSWORD_MISMATCH = 'كلمتا المرور غير متطابقتين'

/** The message for a password the server would refuse, or '' when it is acceptable. */
export const passwordProblem = (password) =>
  (password.length < 10 || !/[\p{L}]/u.test(password) || !/\d/.test(password) ? PASSWORD_RULE : '')

/** Keeps a screen's own wording for a failure the server did not explain (useAction reads the response message). */
export const withFallback = (request, message) => request.catch((err) => {
  if (apiErrorMessage(err, '')) throw err
  throw Object.assign(new Error(message), { response: { ...err?.response, data: { message } } })
})
