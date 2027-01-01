// The academy page is one record edited from several tabs. These keep a save of one part from publishing, or losing,
// what is still being typed in another.

const same = (a, b) => JSON.stringify(a ?? '') === JSON.stringify(b ?? '')
const PAYMENT_KEYS = ['instapayNumber', 'vodafoneCashNumber', 'paymentNote']
const pick = (from, keys) => Object.fromEntries(keys.map((k) => [k, from[k]]))

/** `form` brought up to the newly saved record: fields nobody touched since `base` take its value, edited ones stay. */
export function rebase(form, base, saved) {
  const next = { ...saved }
  for (const key of Object.keys(form)) if (!same(form[key], base?.[key])) next[key] = form[key]
  return next
}

/** Whether the form holds text that was not saved yet. */
export const isDirty = (form, saved) => Boolean(form && saved) && Object.keys(saved).some((k) => !same(form[k], saved[k]))

/** Saving the content tab leaves the payment numbers as they were, and the other way round. */
export const contentBody = (form, saved) => ({ ...form, ...pick(saved, PAYMENT_KEYS) })
export const paymentsBody = (form, saved) => ({ ...saved, ...pick(form, PAYMENT_KEYS) })
