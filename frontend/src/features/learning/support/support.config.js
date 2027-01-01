export const STATUS = {
  OPEN: { label: 'مفتوح', tone: 'brand' },
  IN_PROGRESS: { label: 'قيد المتابعة', tone: 'warning' },
  WAITING_REPLY: { label: 'بانتظار ردك', tone: 'grape' },
  RESOLVED: { label: 'تم الحل', tone: 'success' },
  CLOSED: { label: 'مغلق', tone: 'neutral' },
}
/**
 * WAITING_REPLY means staff answered and it is the student's turn: «بانتظار ردك» to the student, but to whoever
 * handles the request it must read as waiting on the student, not on them.
 */
export const statusOf = (key, staff = false) =>
  staff && key === 'WAITING_REPLY' ? { ...STATUS.WAITING_REPLY, label: 'بانتظار رد الطالب' } : STATUS[key] || STATUS.OPEN
const DONE = ['RESOLVED', 'CLOSED']

/** The stat tiles, from the server's { STATUS: n } over every case, whatever page or filter is showing. */
export function caseTotals(counts = {}) {
  const all = Object.values(counts).reduce((n, c) => n + c, 0)
  const done = DONE.reduce((n, status) => n + (counts[status] || 0), 0)
  return { all, done, open: all - done }
}

export const CATEGORY = {
  ACADEMIC: 'استفسار دراسي', TEACHER: 'تواصل مع المدرس', COMPLAINT: 'شكوى',
  TECHNICAL: 'مشكلة تقنية', PAYMENT: 'المدفوعات', GENERAL: 'استفسار عام',
}
/** The server's limit for a request's details and for each reply. */
export const MAX_MESSAGE = 4000
export const PRIORITY = { NORMAL: 'عادي', HIGH: 'مهم', URGENT: 'عاجل' }
export const DESTINATIONS = { ADMIN: 'الإدارة / خدمة الطلاب', TEACHER: 'مدرس المادة' }

export const HANDLERS = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'SUPPORT', 'TEACHER', 'ASSISTANT']
export const CREATORS = ['STUDENT', 'PARENT']

export const CASE_FILTERS = [
  { value: 'ALL', label: 'كل الطلبات' },
  { value: 'OPEN', label: 'مفتوحة' },
  { value: 'IN_PROGRESS', label: 'قيد المتابعة' },
  { value: 'WAITING_REPLY', label: 'بانتظار رد' },
  { value: 'RESOLVED', label: 'تم الحل' },
  { value: 'CLOSED', label: 'مغلقة' },
]
