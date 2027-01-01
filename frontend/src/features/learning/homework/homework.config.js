/** A student's standing on one assignment: label and chip colours. */

export const STATUS_CFG = {
  RETURNED: { label: 'مطلوب تعديل', c: 'bg-grape-50 text-grape-800' },
  PENDING: { label: 'لم يُسلَّم بعد', c: 'bg-ink-100 text-ink-800' },
  SUBMITTED: { label: 'بانتظار التصحيح', c: 'bg-brand-50 text-brand-800' },
  LATE: { label: 'مُسلَّم متأخراً', c: 'bg-amber-50 text-amber-800' },
  GRADED: { label: 'تم التصحيح', c: 'bg-emerald-50 text-emerald-800' },
  MISSING: { label: 'غائب', c: 'bg-rose-50 text-rose-800' },
}

export const HOMEWORK_STAFF = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT']
export const awaitsMarking = (a) => ['SUBMITTED', 'LATE'].includes(a.myStatus)
export const needsAction = (a) => ['PENDING', 'MISSING', 'RETURNED'].includes(a.myStatus)
