const DIGITS = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 }
const latin = (text) => text.trim().replace(/[٠-٩]/g, (d) => DIGITS[d])

/** Why a phone would be refused, or undefined. Mirrors the server: 7 to 15 digits, with spaces, dashes, brackets and a +. */
export function phoneError(raw) {
  const phone = latin(raw || '')
  if (!phone) return undefined
  if (!/^\+?[0-9 ()-]+$/.test(phone)) return 'رقم التليفون لازم يكون أرقام بس'
  const digits = phone.replace(/\D/g, '').length
  return digits < 7 || digits > 15 ? 'رقم التليفون من ٧ لحد ١٥ رقم' : undefined
}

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

/** What to send: the year's stage goes along, and an empty birth date is left out (the server reads dates only). */
export function studentBody(form) {
  const body = { ...form, fullName: form.fullName.trim(), gradeLevel: levelOf(form.grade) }
  if (body.nationalId !== undefined) body.nationalId = latin(body.nationalId)
  if (!body.birthDate) delete body.birthDate
  return body
}

export const BLANK_GUARDIAN = { fullName: '', phone: '', email: '', relation: 'الأب' }
export const RELATIONS = ['الأب', 'الأم', 'الأخ', 'الأخت', 'قريب', 'وصي']

export function guardianErrors(form) {
  return clean({
    fullName: form.fullName.trim() ? '' : 'اكتب اسم ولي الأمر',
    phone: phoneError(form.phone) || (!form.phone.trim() && !form.email.trim() ? 'اكتب التليفون أو الإيميل عشان نقدر نوصله' : ''),
    email: form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? 'الإيميل مش مكتوب صح' : '',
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
