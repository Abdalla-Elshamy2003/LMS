import { apiErrorMessage } from '../../lib/apiError.js'

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const PASSWORD_RULE = 'كلمة المرور يجب أن تكون 10 أحرف على الأقل وتحتوي على حروف وأرقام'
export const PASSWORD_MISMATCH = 'كلمتا المرور غير متطابقتين'

/**
 * The message for a phone the server would refuse, or '' when it is acceptable — the same rule as the backend's
 * Phones: Latin or Arabic digits, spaces, dashes, brackets and a leading +, with 7 to 15 digits.
 */
export const phoneProblem = (phone) => {
  const latin = phone.trim().replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
  if (!/^\+?[0-9 ()-]+$/.test(latin)) return 'رقم التليفون لازم يكون أرقام بس'
  const digits = latin.replace(/\D/g, '').length
  return digits < 7 || digits > 15 ? 'رقم التليفون من ٧ لحد ١٥ رقم' : ''
}

/** The message for a password the server would refuse, or '' when it is acceptable. */
export const passwordProblem = (password) =>
  (password.length < 10 || !/[\p{L}]/u.test(password) || !/\d/.test(password) ? PASSWORD_RULE : '')

/** Keeps a screen's own wording for a failure the server did not explain (useAction reads the response message). */
export const withFallback = (request, message) => request.catch((err) => {
  if (apiErrorMessage(err, '')) throw err
  throw Object.assign(new Error(message), { response: { ...err?.response, data: { message } } })
})
