// A price box that can't turn into "free" by accident: free is a choice of its own, and an emptied box is a mistake.

export const MAX_PRICE = 1_000_000

/** A saved price as the form holds it: `{ price: '150', free: false }`. Nothing saved yet leaves the box empty. */
export const priceForm = (saved) => {
  if (saved === null || saved === undefined || saved === '') return { price: '', free: false }
  return Number(saved) === 0 ? { price: '', free: true } : { price: String(saved), free: false }
}

/** What is wrong with the price, in words, or '' when it can be saved. Mirrors the server. */
export function priceProblem({ price, free }) {
  if (free) return ''
  const text = String(price ?? '').trim()
  if (!text) return 'اكتب السعر، أو علّم على «مجاني»'
  const n = Number(text)
  if (!Number.isFinite(n) || n < 0 || n > MAX_PRICE) return 'السعر مش صحيح'
  if (n === 0) return 'لو من غير فلوس علّم على «مجاني»'
  return ''
}

/** The number to send; null for an empty box, which the server refuses. */
export const priceValue = ({ price, free }) => {
  if (free) return 0
  return String(price ?? '').trim() === '' ? null : Number(price)
}
