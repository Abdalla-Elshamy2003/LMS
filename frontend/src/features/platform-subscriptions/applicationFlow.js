// Extension kept so Node's test runner can load this file as well as Vite.

/**
 * A visitor's platform subscription application, without the network: the request body, its idempotency key, the
 * wording of the server's refusals and what is kept for tracking. The calls themselves live in applicationsApi.js.
 */

/** Who the subscription is for. CENTER here is the applicant's kind; the CENTER_ADMIN role is only given at provisioning. */
export const APPLICANT_TYPES = [
  { key: 'TEACHER', label: 'مدرس مستقل', institution: 'اسم الأكاديمية أو النشاط' },
  { key: 'CENTER', label: 'سنتر أو أكاديمية', institution: 'اسم السنتر أو المؤسسة' },
]
export const applicantType = (key) => APPLICANT_TYPES.find((t) => t.key === key) || null

export const MESSAGE_MAX = 2000

/** The kinds of applicant a plan accepts, as the catalogue states them. */
export const applicantTypesFor = (plan) => APPLICANT_TYPES.filter((t) => plan?.accountTypes?.includes(t.key))

/** The chosen kind while the plan accepts it, else the plan's only kind, else '' so the person has to choose. */
export function resolveApplicantType(plan, chosen) {
  const allowed = applicantTypesFor(plan)
  if (allowed.some((t) => t.key === chosen)) return chosen
  return allowed.length === 1 ? allowed[0].key : ''
}

const text = (value) => String(value ?? '').trim() || null

/** The request body. Expected counts stay the text the person chose; a range is never turned into a number. */
export function applicationRequest(form, plan) {
  return {
    planId: plan.id,
    accountType: form.accountType,
    fullName: text(form.fullName),
    email: text(form.email),
    phone: text(form.phone),
    institutionName: text(form.institutionName),
    institutionType: form.accountType === 'CENTER' ? text(form.institutionType) : null,
    expectedStudents: text(form.expectedStudents),
    expectedTeachers: text(form.expectedTeachers),
    message: text(form.message),
  }
}

/** 32 random hex characters. crypto.randomUUID is missing on plain-http addresses, getRandomValues is not. */
export function newRequestKey(random = globalThis.crypto) {
  return Array.from(random.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Hands out one key per distinct request: sending the same details again after a lost reply reuses the key, so the
 * server returns the first application instead of making a second; changed details get a new key.
 */
export function requestKeeper(makeKey = newRequestKey) {
  let last = null
  return (body) => {
    const fingerprint = JSON.stringify(body)
    if (last?.fingerprint !== fingerprint) last = { fingerprint, key: makeKey() }
    return last.key
  }
}

const REFUSALS = {
  PLAN_QUOTE_REQUIRED: 'الخطة دي بعرض سعر. ابعت الطلب تاني وهيوصل لفريق دروس كطلب عرض سعر.',
  PLAN_NOT_EFFECTIVE: 'الخطة دي لسه ما بدأتش. اختار خطة تانية أو تواصل معنا.',
  PLAN_TERMS_INCOMPLETE: 'شروط الخطة دي غير مكتملة حالياً. اختار خطة تانية أو تواصل معنا.',
  PLAN_ACCOUNT_TYPE_INELIGIBLE: 'الخطة دي مش متاحة لنوع الحساب اللي اخترته.',
  'Invalid email': 'البريد الإلكتروني غير صحيح.',
  'Invalid phone': 'رقم الموبايل غير صحيح.',
}

/** True when the refusal means the plan on screen no longer matches the catalogue, which should then be reloaded. */
export const catalogueChanged = (status, message) => status === 404 || (status === 409 && /^PLAN_/.test(message || ''))

export function submitErrorMessage(status, message) {
  if (REFUSALS[message]) return REFUSALS[message]
  if (status === 404) return 'الخطة دي ما بقتش متاحة. حدّثنا قائمة الخطط، اختار خطة تانية.'
  if (status === 429) return 'محاولات كثيرة. حاول مرة أخرى بعد شوية.'
  if (status === 503) return 'تقديم الطلبات غير متاح مؤقتاً. حاول مرة أخرى بعد شوية.'
  if (status === 400) return 'راجع البيانات المطلوبة وحاول مرة أخرى.'
  if (status == null) return 'ما وصلناش رد. اتأكد من النت. اضغط إرسال تاني بنفس البيانات، ومش هيتسجل طلب مكرر.'
  return 'تعذّر إرسال الطلب. حاول مرة أخرى.'
}

/** Why tracking could not be read. An expired access is not an expired invoice, and neither is an outage. */
export function trackingProblem(status) {
  if (status === 401) return { kind: 'access', message: 'صلاحية متابعة الطلب من هنا انتهت أو غير صحيحة.' }
  if (status === 429) return { kind: 'busy', message: 'محاولات كثيرة. استنى شوية وحاول مرة أخرى.' }
  return { kind: 'outage', message: 'خدمة المتابعة غير متاحة حالياً. حاول مرة أخرى.' }
}

const STORAGE_KEY = 'droos_platform_application'

/**
 * What tracking needs, kept on this device so the application can be followed after the tab is closed: the reference
 * and its access token, which the server expires. The token is sent as a header and never placed in a URL, on screen
 * or in a log. «إزالة من الجهاز» on the tracking page forgets it.
 */
export function saveApplication({ publicRef, accessToken }, storage = globalThis.localStorage) {
  try { storage.setItem(STORAGE_KEY, JSON.stringify({ publicRef, accessToken })); return true } catch { return false }
}
export function readApplication(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(STORAGE_KEY) || 'null')
    return saved?.publicRef && saved?.accessToken ? saved : null
  } catch { return null }
}
export function forgetApplication(storage = globalThis.localStorage) {
  try { storage.removeItem(STORAGE_KEY) } catch { /* nothing was kept */ }
}
