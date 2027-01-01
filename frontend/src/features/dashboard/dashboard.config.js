import { Award, BookOpen, CalendarCheck, ClipboardList, FileQuestion, LifeBuoy, Trophy, UserRound, Wallet } from 'lucide-react'

export const ADMIN_DASHBOARD_ROLES = ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACADEMIC_MANAGER', 'ACCOUNTANT']
export const TEACHING_ROLES = ['TEACHER', 'ASSISTANT']

/** Which API feeds each role's dashboard. Roles without an entry render without a dashboard payload. */
export function dashboardEndpoint(role) {
  if (ADMIN_DASHBOARD_ROLES.includes(role)) return '/dashboard/admin'
  if (TEACHING_ROLES.includes(role)) return '/dashboard/teacher'
  if (role === 'STUDENT') return '/dashboard/me'
  if (role === 'PARENT') return '/dashboard/parent'
  return null
}

/** Tag tone per academic status. The label always carries the meaning. */
export const ACADEMIC_TONE = { EXCELLENT: 'success', GOOD: 'brand', AVERAGE: 'neutral', NEEDS_ATTENTION: 'warning', AT_RISK: 'danger' }
export const NEEDS_FOLLOW_UP = ['NEEDS_ATTENTION', 'AT_RISK']

export const HOMEWORK_STATUS = {
  PENDING: { label: 'لم يُسلَّم بعد', tone: 'neutral' },
  SUBMITTED: { label: 'بانتظار التصحيح', tone: 'brand' },
  LATE: { label: 'مُسلَّم متأخراً', tone: 'warning' },
  GRADED: { label: 'تم التصحيح', tone: 'success' },
  MISSING: { label: 'غائب', tone: 'danger' },
}

/** A child's place in a course, in words. */
export const ENROLLMENT_STATUS = {
  ACTIVE: { label: 'مشترك', tone: 'success' },
  COMPLETED: { label: 'خلّص الكورس', tone: 'brand' },
  TRIAL: { label: 'في انتظار الدفع', tone: 'warning' },
  PENDING_PAYMENT: { label: 'في انتظار الدفع', tone: 'warning' },
  SUSPENDED: { label: 'متوقف', tone: 'danger' },
  INACTIVE: { label: 'متوقف', tone: 'neutral' },
  DROPPED: { label: 'خرج من الكورس', tone: 'neutral' },
  CANCELLED: { label: 'اتلغى', tone: 'neutral' },
  EXPIRED: { label: 'اشتراكه انتهى', tone: 'warning' },
}

export const LEVEL_LABEL = { DIAMOND: 'ماسي', PLATINUM: 'بلاتيني', GOLD: 'ذهبي', SILVER: 'فضي', BRONZE: 'برونزي' }

export const STUDENT_SHORTCUTS = [
  { to: '/app/courses', label: 'الكورسات', icon: BookOpen },
  { to: '/app/academic-profile', label: 'ملفي ودرجاتي', icon: UserRound },
  { to: '/app/schedule', label: 'جدولي الدراسي', icon: CalendarCheck },
  { to: '/app/exams', label: 'الامتحانات', icon: FileQuestion },
  { to: '/app/homework', label: 'الواجبات', icon: ClipboardList },
  { to: '/app/certificates', label: 'شهاداتي', icon: Award },
  { to: '/app/leaderboard', label: 'لوحة الشرف', icon: Trophy },
  { to: '/app/support', label: 'اسأل مدرسك أو الإدارة', icon: LifeBuoy },
]

export const PARENT_SHORTCUTS = [
  { to: '/app/schedule', label: 'جداول الأبناء', icon: CalendarCheck },
  { to: '/app/family/finance', label: 'المصروفات', icon: Wallet },
  { to: '/app/support', label: 'تواصل أو قدّم شكوى', icon: LifeBuoy },
]

export const STUDENT_RINGS = [
  { key: 'overallPercent', label: 'المعدل العام', color: 'brand' },
  { key: 'attendanceRate', label: 'نسبة الحضور', color: 'mint' },
  { key: 'homeworkRate', label: 'الواجبات', color: 'sun' },
  { key: 'avgScore', label: 'متوسط الدرجات', color: 'grape' },
]
