import { BookOpen, Check, Clock, History, ShieldCheck, X } from 'lucide-react'

/** Attendance statuses. `tone` is a Tag tone; the label always carries the meaning. */
export const STATUS = {
  PRESENT: { label: 'حاضر', tone: 'success', icon: Check },
  LATE: { label: 'متأخر', tone: 'warning', icon: Clock },
  ABSENT: { label: 'غائب', tone: 'danger', icon: X },
  EXCUSED: { label: 'بعذر', tone: 'brand', icon: ShieldCheck },
  UNMARKED: { label: 'لم يُسجَّل بعد', tone: 'neutral' },
}

/** The statuses a teacher can set by hand, in the order the roster shows them. */
export const MARKABLE = ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED']

/** What state a session is in, in words. */
export const SESSION_STATE = {
  OPEN: { label: 'شغّالة', tone: 'success' },
  CLOSED: { label: 'انتهت', tone: 'neutral' },
  SCHEDULED: { label: 'لم تبدأ بعد', tone: 'brand' },
}
export const sessionStateLabel = (status) => (SESSION_STATE[status] || SESSION_STATE.SCHEDULED).label

export const STUDENT_TABS = [
  { key: 'sessions', label: 'اختر الكورس وسجّل حضورك', icon: BookOpen },
  { key: 'history', label: 'سجل حضوري', icon: History },
]

export const TEACHING_ROLES = ['TEACHER', 'ASSISTANT']
