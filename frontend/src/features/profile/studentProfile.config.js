import { UserX, Clock, ClipboardCheck, FileCheck, FileX, BookOpen, Wallet, AlertTriangle } from 'lucide-react'
import { palette } from '../../theme/tokens'

/** Timeline icon names sent by the API, mapped to an icon and a tint. */
export const TIMELINE_ICONS = {
  'user-x': { icon: UserX, color: 'bg-rose-50 text-rose-700' },
  clock: { icon: Clock, color: 'bg-amber-50 text-amber-700' },
  'clipboard-check': { icon: ClipboardCheck, color: 'bg-brand-50 text-brand-700' },
  'file-check': { icon: FileCheck, color: 'bg-emerald-50 text-emerald-700' },
  'file-x': { icon: FileX, color: 'bg-rose-50 text-rose-700' },
  'book-open': { icon: BookOpen, color: 'bg-brand-50 text-brand-700' },
  wallet: { icon: Wallet, color: 'bg-mint-50 text-mint-700' },
  'alert-triangle': { icon: AlertTriangle, color: 'bg-rose-50 text-rose-700' },
}
export const TIMELINE_FALLBACK = { icon: Clock, color: 'bg-ink-100 text-ink-600' }

export const GRADE_CATEGORIES = [
  ['QUIZ', 'اختبار قصير'], ['EXAM', 'امتحان'], ['HOMEWORK', 'واجب'],
  ['ORAL', 'شفوي'], ['PARTICIPATION', 'مشاركة'], ['OTHER', 'أخرى'],
]

const CATEGORY_LABELS = { ...Object.fromEntries(GRADE_CATEGORIES), MIDTERM: 'نصف الفصل', FINAL: 'نهائي' }
export const catLabel = (c) => CATEGORY_LABELS[c] || c

export const GRADING_ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT']
/** Who may correct a student's record and link their guardians. */
export const RECORD_ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'TEACHER', 'ASSISTANT']
export const NOTES_ROLES = ['TEACHER', 'ASSISTANT']

/** The four headline rates on a student's record, each in one of the logo inks. */
export const SUMMARY_RINGS = [
  { key: 'overallPercent', label: 'المعدل العام', color: palette.brand[600] },
  { key: 'attendanceRate', label: 'نسبة الحضور', color: palette.mint[500] },
  { key: 'homeworkRate', label: 'الواجبات', color: palette.sun[500] },
  { key: 'avgScore', label: 'متوسط الدرجات', color: palette.grape[500] },
]
