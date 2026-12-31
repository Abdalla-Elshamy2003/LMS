// Extension kept so Node's test runner can load this file as well as Vite.
import { STORAGE_UNITS } from './plans.js'

/** The Super Admin's new-plan form: its blank state, its checks, the request body and the wording of refusals. */

const two = (n) => String(n).padStart(2, '0')
/** Local time as a datetime-local input writes it. */
export const localDateTime = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`

const limit = () => ({ mode: 'LIMITED', value: '' })
export const blankPlan = (now = new Date()) => ({
  name: '', code: '', publicKey: '', pricingMode: 'FIXED', price: '', currency: 'EGP', eligibleAccountTypes: [],
  teacherSeats: limit(), activeStudents: limit(), storage: { ...limit(), unit: 'GB' }, additionalStudentPrice: '', effectiveAt: localDateTime(now),
})

const MONEY = /^\d{1,10}(\.\d{1,2})?$/
const COUNT = /^\d{1,9}$/
const QUANTITY = /^\d{1,6}(\.\d{1,2})?$/

/**
 * What is wrong with the form, by field; empty when it can be sent. A priced plan must state every limit, because the
 * server refuses to publish one that does not and a draft cannot be edited afterwards. A quote plan has no price.
 */
export function planErrors(form) {
  const errors = {}
  const fixed = form.pricingMode === 'FIXED'
  if (!form.name.trim()) errors.name = 'اكتب اسم الخطة.'
  if (!/^[A-Z][A-Z0-9_-]{1,63}$/.test(form.code)) errors.code = 'حروف إنجليزي كبيرة وأرقام، ويبدأ بحرف. مثال: GROWTH'
  if (!/^[a-z][a-z0-9_-]{1,63}$/.test(form.publicKey)) errors.publicKey = 'حروف إنجليزي صغيرة وأرقام، ويبدأ بحرف. مثال: growth'
  if (!/^[A-Z]{3}$/.test(form.currency)) errors.currency = 'رمز من 3 حروف. مثال: EGP'
  if (!form.eligibleAccountTypes.length) errors.eligibleAccountTypes = 'اختار نوع حساب واحد على الأقل.'
  if (!form.effectiveAt || Number.isNaN(new Date(form.effectiveAt).getTime())) errors.effectiveAt = 'حدد تاريخ بداية الخطة.'
  if (fixed) {
    if (!MONEY.test(form.price) || Number(form.price) <= 0) errors.price = 'سعر أكبر من صفر، بحد أقصى رقمين عشريين.'
    if (!MONEY.test(form.additionalStudentPrice)) errors.additionalStudentPrice = 'اكتب رسوم الطالب الإضافي، أو 0 لو مفيش.'
    if (form.teacherSeats.mode === 'LIMITED' && !COUNT.test(form.teacherSeats.value)) errors.teacherSeats = 'اكتب عدد صحيح.'
    if (form.activeStudents.mode === 'LIMITED' && !COUNT.test(form.activeStudents.value)) errors.activeStudents = 'اكتب عدد صحيح.'
    if (form.storage.mode === 'LIMITED' && !QUANTITY.test(form.storage.value)) errors.storage = 'اكتب المساحة بالأرقام.'
  }
  return errors
}

const toLimit = ({ mode, value }, factor = 1) => (mode === 'UNLIMITED' ? { mode, value: null } : { mode, value: Math.round(Number(value) * factor) })

/** The body of POST /api/platform/admin/plans. Limits of a quote plan are left out: they are agreed per customer. */
export function planRequest(form) {
  const fixed = form.pricingMode === 'FIXED'
  return {
    code: form.code,
    name: form.name.trim(),
    price: fixed ? Number(form.price) : null,
    currency: form.currency,
    publicKey: form.publicKey,
    pricingMode: form.pricingMode,
    commercialTerms: {
      billingPeriod: 'CALENDAR_MONTH',
      eligibleAccountTypes: form.eligibleAccountTypes,
      teacherSeats: fixed ? toLimit(form.teacherSeats) : null,
      activeStudents: fixed ? toLimit(form.activeStudents) : null,
      storageBytes: fixed ? toLimit(form.storage, STORAGE_UNITS[form.storage.unit]) : null,
      additionalStudentPrice: fixed ? Number(form.additionalStudentPrice) : null,
      features: {},
      restrictions: {},
      version: 1,
      effectiveAt: new Date(form.effectiveAt).toISOString(),
    },
  }
}

const REFUSALS = {
  INVALID_PLAN_TERMS: 'الخادم رفض شروط الخطة. راجع السعر والحدود.',
  'Platform plan code already exists': 'الكود أو مفتاح الرابط مستخدم في خطة تانية.',
  'Platform plan is already published': 'الخطة دي منشورة بالفعل.',
  'Platform plan is invalid for publication': 'الخطة ناقصها شروط لازمة للنشر، ومينفعش تتنشر كده. أنشئ خطة جديدة بالشروط كاملة.',
}
export function planAdminError(status, message) {
  if (REFUSALS[message]) return REFUSALS[message]
  if (status === 403) return 'إدارة خطط المنصة متاحة لمدير المنصة بس.'
  if (status === 404) return 'الخطة غير موجودة.'
  return 'تعذّر تنفيذ العملية. حاول مرة أخرى.'
}
