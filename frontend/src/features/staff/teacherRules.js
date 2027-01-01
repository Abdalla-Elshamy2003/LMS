import { EMAIL_RE, passwordProblem, phoneProblem } from '../auth/rules.js'

/** The server's limits for a staff account (UserService). */
export const MAX = { fullName: 120, title: 120, email: 254, subjects: 300, bio: 2000, photoUrl: 1000 }

export const BLANK = { fullName: '', email: '', phone: '', password: '', title: '', subjects: '', bio: '', photoUrl: '' }

/** An address the system made up for a teacher who signs in with a username; nobody reads its mail. */
export const hasRealEmail = (teacher) => Boolean(teacher.email) && !teacher.email.endsWith('@accounts.local')

/** The form of a saved teacher, as the staff list returns them. */
export const formOf = (teacher) => ({
  ...Object.fromEntries(Object.keys(BLANK).filter((k) => k !== 'password').map((k) => [k, teacher[k] || ''])),
  email: hasRealEmail(teacher) ? teacher.email : '',
})

const photoProblem = (url) => (url && !/^(https?:\/\/|\/(?!\/))/.test(url) ? 'الرابط لازم يبدأ بـ https://' : '')

/** What is wrong with each field, keyed by field; empty when the form can be sent. `password` is checked only when asked for, and a blank email is fine for a teacher who signs in with a username. */
export function teacherProblems(form, { needPassword = false, needEmail = true } = {}) {
  const email = form.email.trim(), phone = form.phone.trim()
  const problems = {
    fullName: form.fullName.trim() ? '' : 'اكتب اسم المدرس',
    email: (!email && !needEmail) || EMAIL_RE.test(email) ? '' : 'اكتب بريد إلكتروني صحيح، زي teacher@example.com',
    phone: phone ? phoneProblem(phone) : '',
    photoUrl: photoProblem(form.photoUrl.trim()),
    password: needPassword ? passwordProblem(form.password) : '',
  }
  return Object.fromEntries(Object.entries(problems).filter(([, message]) => message))
}
