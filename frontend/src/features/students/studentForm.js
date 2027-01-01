import { EMAIL_RE, phoneProblem } from '../auth/rules.js'

const latin = (text) => text.trim().replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660)

/** Why an optional phone would be refused, or undefined. */
export const phoneError = (raw) => (raw?.trim() && phoneProblem(raw)) || undefined

const clean = (errors) => Object.fromEntries(Object.entries(errors).filter(([, message]) => message))

/** The stage a school year belongs to, so nobody types it twice. */
export const levelOf = (grade) => ['ابتدائي', 'إعدادي', 'ثانوي'].find((level) => grade.includes(level)) || (grade.startsWith('روضة') ? 'روضة' : '')

export const BLANK_STUDENT = { fullName: '', grade: 'الصف الثالث الثانوي', phone: '', school: '' }

/** The form for an existing student; staff-only fields arrive only for staff. */
export const studentForm = ({ summary: s, school, nationalId, birthDate, gender, notes }) => ({
  fullName: s.fullName, grade: s.grade || '', phone: s.phone || '', school: school || '', status: s.status,
  nationalId: nationalId || '', birthDate: birthDate || '', gender: gender || '', notes: notes || '',
})

export function studentErrors(form) {
  return clean({
    fullName: !form.fullName.trim() ? 'اكتب اسم الطالب' : form.fullName.trim().length > 150 ? 'الاسم طويل، خليه ١٥٠ حرف بالكتير' : '',
    phone: phoneError(form.phone),
    nationalId: form.nationalId && !/^\d{14}$/.test(latin(form.nationalId)) ? 'الرقم القومي ١٤ رقم' : '',
  })
}

/** The roles the server shows a national ID to. Everyone else sends nothing about it, so nothing is wiped. */
export const SEES_NATIONAL_ID = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER']

/** What to send: the year's stage goes along, and an empty birth date is left out (the server reads dates only). */
export function studentBody(form, withNationalId = true) {
  const body = { ...form, fullName: form.fullName.trim(), gradeLevel: levelOf(form.grade) }
  if (body.nationalId !== undefined) body.nationalId = latin(body.nationalId)
  if (!withNationalId) delete body.nationalId
  if (!body.birthDate) delete body.birthDate
  return body
}

export const BLANK_GUARDIAN = { fullName: '', phone: '', email: '', relation: 'الأب' }
export const RELATIONS = ['الأب', 'الأم', 'الأخ', 'الأخت', 'قريب', 'وصي']

export function guardianErrors(form) {
  return clean({
    fullName: form.fullName.trim() ? '' : 'اكتب اسم ولي الأمر',
    phone: phoneError(form.phone) || (!form.phone.trim() && !form.email.trim() ? 'اكتب التليفون أو الإيميل عشان نقدر نوصله' : ''),
    email: form.email.trim() && !EMAIL_RE.test(form.email.trim()) ? 'الإيميل مش مكتوب صح' : '',
  })
}

/** What the server would refuse about a hand-entered mark. */
export function gradeErrors({ title, score, maxScore }) {
  const max = Number(maxScore), got = Number(score)
  return clean({
    title: title.trim() ? '' : 'اكتب اسم التقييم',
    maxScore: maxScore === '' || !(max > 0) ? 'لازم تبقى أكبر من صفر' : '',
    score: score === '' ? 'اكتب الدرجة' : got < 0 || (max > 0 && got > max) ? `من صفر لحد ${max.toLocaleString('ar-EG')}` : '',
  })
}
