// Extension kept so Node's test runner can load this file as well as Vite.
import { teacherLimitState } from './subscription.js'

/**
 * A registered Droos teacher joining a center (designs 23, 24). Pure helpers only. There is no search, request,
 * accept or reject endpoint yet, so every capability is off and the UI shows the flow without sending anything.
 * The server will own the lookup (an authorised, exact-mobile search of teachers only), the request, the teacher's
 * acceptance and the seat count. Nothing here reads or counts real users.
 */
export const CENTER_MEMBERSHIP_CAPABILITIES = {
  canSearchTeachers: false,
  canRequestMembership: false,
  canRespond: false,
  reason: 'بانتظار ربط الواجهة الخلفية',
}

/** A membership request's state as the server will send it (proposed enum, see AGREED_RULES_REQUIREMENTS.md). */
export const MEMBERSHIP_REQUEST_STATES = {
  PENDING: { label: 'بانتظار موافقة المدرس', tone: 'amber' },
  ACCEPTED: { label: 'انضم للسنتر', tone: 'emerald' },
  REJECTED: { label: 'رفض الطلب', tone: 'rose' },
  CANCELLED: { label: 'ملغي', tone: 'ink' },
}
export const membershipRequestState = (key) => MEMBERSHIP_REQUEST_STATES[key] || null

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩'
const EXTENDED_ARABIC = '۰۱۲۳۴۵۶۷۸۹'

/** Western digits, no spaces or separators, local "01…" form for +20 / 0020 / 20 prefixes. Formatting only. */
export function normalizeMobile(input) {
  let s = String(input || '')
    .replace(/[٠-٩]/g, (d) => ARABIC_INDIC.indexOf(d))
    .replace(/[۰-۹]/g, (d) => EXTENDED_ARABIC.indexOf(d))
    .replace(/[\s\-().]/g, '')
  if (s.startsWith('+20')) s = `0${s.slice(3)}`
  else if (s.startsWith('0020')) s = `0${s.slice(4)}`
  else if (/^20\d{10}$/.test(s)) s = `0${s.slice(2)}`
  return s
}

/** An Egyptian mobile number in local form (010, 011, 012 or 015 and eight more digits). */
export const isEgyptianMobile = (normalized) => /^01[0125]\d{8}$/.test(String(normalized || ''))

/**
 * What the lookup showed, from the server's answer only. Null = not searched or unavailable; { found: false } = no
 * such teacher; { found: true, teacher } = the public card the server chose to return (name, subject, initials).
 * The server decides what is shared: never a phone list, other centers' private data or a non-teacher account.
 */
export function teacherLookupState(result) {
  if (result == null) return null
  return result.teacher ? { found: true, teacher: result.teacher } : { found: false }
}

/** The center's seats after the server's limits response; null when unknown so nothing is counted locally. */
export const seatState = (seats) => teacherLimitState(seats)

/**
 * The requests a teacher can act on (design 24): null = unavailable (no endpoint), [] = none, else only the PENDING
 * ones, as the server sent them. The server must scope the list to the signed-in teacher.
 */
export function pendingInvitations(invitations) {
  if (!Array.isArray(invitations)) return null
  return invitations.filter((i) => i && i.state === 'PENDING')
}
