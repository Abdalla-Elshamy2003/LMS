import { EMAIL_RE, phoneProblem } from '../auth/rules.js'

/** The server's limits for POST /public/contact. */
export const INQUIRY_LIMITS = { fullName: 120, email: 254, message: 2000 }

/** What is wrong with each field of a plain inquiry. Empty when it can be sent. */
export function inquiryProblems(form) {
  const problems = {}
  if (!form.fullName.trim()) problems.fullName = 'اكتب اسمك'
  if (!EMAIL_RE.test(form.email.trim())) problems.email = 'اكتب إيميل صحيح عشان نرد عليك'
  if (form.phone.trim() && phoneProblem(form.phone)) problems.phone = phoneProblem(form.phone)
  return problems
}
