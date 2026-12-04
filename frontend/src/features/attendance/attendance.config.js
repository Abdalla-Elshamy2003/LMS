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

/** A session a student cannot check into: closed, or not opened yet. */
export const sessionStateLabel = (status) => (status === 'CLOSED' ? 'انتهت' : 'لم تبدأ بعد')

export const STUDENT_TABS = [
  { key: 'sessions', label: 'اختر الكورس وسجّل حضورك', icon: BookOpen },
  { key: 'history', label: 'سجل حضوري', icon: History },
]

export const TEACHING_ROLES = ['TEACHER', 'ASSISTANT']

/** Sessions filtered by subject, teacher and day (yyyy-MM-dd); an empty filter matches everything. */
export const filterSessions = (sessions, { subject, teacherName, date }) => sessions.filter((s) =>
  (!subject || s.subject === subject)
  && (!teacherName || s.teacherName === teacherName)
  && (!date || (s.scheduledStart && s.scheduledStart.slice(0, 10) === date)))

export const uniqueOptions = (sessions, key, allLabel) => [
  { value: '', label: allLabel },
  ...[...new Set(sessions.map((s) => s[key]).filter(Boolean))].map((value) => ({ value, label: value })),
]
