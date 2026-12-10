/**
 * InstaPay receipt rules, kept as pure functions for the future secured upload endpoint. Nothing in the UI selects,
 * reads or sends a file yet: RECEIPT_UPLOAD.enabled stays false until the backend service exists, and the Contact
 * request body never carries receipt data.
 */

export const RECEIPT_UPLOAD = {
  enabled: false,
  unavailableNote: 'رفع إيصال InstaPay غير متاح حاليًا، وسيتم تفعيله بعد تجهيز خدمة الدفع.',
}

export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024

/** Accepted types: each extension must arrive with its matching MIME type, so a renamed file is not accepted. */
const ACCEPTED = {
  png: ['image/png'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  pdf: ['application/pdf'],
}

export const RECEIPT_RULES_LABEL = 'PNG أو JPG/JPEG أو PDF — بحد أقصى 5 ميجابايت'

/** The value for a file input's accept attribute. */
export const RECEIPT_ACCEPT = '.png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf'

export const RECEIPT_ERRORS = {
  MISSING: 'اختر ملف الإيصال.',
  TYPE: 'نوع الملف غير مدعوم. الأنواع المسموحة: PNG أو JPG/JPEG أو PDF.',
  EMPTY: 'الملف فارغ.',
  SIZE: 'حجم الملف أكبر من 5 ميجابايت.',
}

const extensionOf = (name) => {
  const match = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/)
  return match ? match[1] : ''
}

/** { ok: true } or { ok: false, error } for a File-like { name, type, size }. Reads metadata only, never contents. */
export function validateReceipt(file) {
  if (!file) return { ok: false, error: RECEIPT_ERRORS.MISSING }
  const mimes = ACCEPTED[extensionOf(file.name)]
  if (!mimes || !mimes.includes(String(file.type || '').toLowerCase())) return { ok: false, error: RECEIPT_ERRORS.TYPE }
  const size = Number(file.size)
  if (!Number.isFinite(size) || size <= 0) return { ok: false, error: RECEIPT_ERRORS.EMPTY }
  if (size > RECEIPT_MAX_BYTES) return { ok: false, error: RECEIPT_ERRORS.SIZE }
  return { ok: true }
}
