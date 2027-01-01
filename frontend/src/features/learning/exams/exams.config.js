import { TYPES } from '../../assessment/QuestionEditor'

export const DIFFICULTY = { EASY: { label: 'سهل', c: 'bg-emerald-50 text-emerald-800' }, MEDIUM: { label: 'متوسط', c: 'bg-amber-50 text-amber-800' }, HARD: { label: 'صعب', c: 'bg-rose-50 text-rose-800' } }
export const QUESTION_TYPE = Object.fromEntries(TYPES)
export const EXAM_STAFF = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER']
/** Where an exam stands for the teacher: label and chip colours. */
export const EXAM_STATE = { DRAFT: ['مسودة', 'bg-ink-100 text-ink-700'], SCHEDULED: ['مجدول', 'bg-brand-50 text-brand-800'], LIVE: ['متاح للطلاب', 'bg-emerald-50 text-emerald-800'], ENDED: ['انتهت نافذته', 'bg-amber-50 text-amber-800'], CLOSED: ['مغلق', 'bg-rose-50 text-rose-800'] }
export const examState = (e, now = Date.now()) => e.status === 'DRAFT' ? 'DRAFT' : e.status === 'CLOSED' ? 'CLOSED' : e.startAt && Date.parse(e.startAt) > now ? 'SCHEDULED' : e.endAt && Date.parse(e.endAt) < now ? 'ENDED' : 'LIVE'

/** Who may open results and mark essays (the server's GRADERS): a content manager writes exams but never sees students' answers. */
export const EXAM_GRADERS = EXAM_STAFF.filter((role) => role !== 'CONTENT_MANAGER')

const ORDER = ['LIVE', 'DRAFT', 'SCHEDULED', 'ENDED', 'CLOSED']
/** Exams waiting for marking first, then open ones, then what is coming; newest first inside each. */
export const byUrgency = (now = Date.now()) => (a, b) =>
  (b.pendingManual > 0) - (a.pendingManual > 0) || ORDER.indexOf(examState(a, now)) - ORDER.indexOf(examState(b, now)) || b.id - a.id
