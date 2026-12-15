import { GRADES } from '../../../lib/format'
import { sameYear } from '../../../lib/schoolYears'
import { EMAIL_RE, PASSWORD_MISMATCH, passwordProblem, phoneProblem } from '../rules'

export const EDUCATION_TYPES = ['عادي', 'لغات', 'تجريبي']
export const TEACHER_UNAVAILABLE = 'صفحة المدرس دي مش متاحة حالياً'

export const priceOf = (course) => Number(course?.finalPrice ?? course?.price ?? 0)

// The teacher's years in school order, whatever spelling each course used.
const rank = (year) => { const i = GRADES.findIndex((g) => sameYear(g, year)); return i < 0 ? 999 : i }
export const sortYears = (list) => [...list].sort((a, b) => rank(a) - rank(b))

const problem = (field, message) => ({ field, message })

/** The first thing wrong with the account step, or null. With email codes on, there is no password to check. */
export function accountProblem(form, emailMode) {
  if (!form.fullName.trim()) return problem('fullName', 'الاسم الكامل مطلوب')
  if (!EMAIL_RE.test(form.email.trim())) return problem('email', 'أدخل بريداً إلكترونياً صحيحاً')
  if (!emailMode) {
    const weak = passwordProblem(form.password)
    if (weak) return problem('password', weak)
    if (form.password !== form.confirmPassword) return problem('confirmPassword', PASSWORD_MISMATCH)
  }
  if (!form.phone.trim()) return problem('phone', 'رقم الهاتف مطلوب')
  if (phoneProblem(form.phone)) return problem('phone', phoneProblem(form.phone))
  return null
}

/** The first thing wrong with the teacher/year/course step, or null. */
export function enrollProblem(form, slug) {
  if (!slug) return problem('teacher', 'اختار المدرس اللي عايز تسجّل معاه')
  if (!form.grade) return problem('grade', 'اختار سنتك الدراسية')
  if (form.nationalId && !/^\d{14}$/.test(form.nationalId.trim())) return problem('nationalId', 'الرقم القومي يجب أن يتكون من 14 رقماً')
  if (form.guardianPhone?.trim() && phoneProblem(form.guardianPhone)) return problem('guardianPhone', phoneProblem(form.guardianPhone))
  return null
}

/** The body of POST /public/register. */
export const registerPayload = (form, { slug, emailMode, emailVerificationToken }) => ({
  fullName: form.fullName.trim(),
  email: form.email.trim(),
  password: emailMode ? null : form.password,
  emailVerificationToken,
  phone: form.phone.trim(),
  grade: form.grade || null,
  nationalId: form.nationalId.trim() || null,
  educationType: form.educationType,
  guardianName: form.guardianName || null,
  guardianPhone: form.guardianPhone?.trim() || null,
  courseId: form.courseId || null,
  tenantSlug: slug,
})
