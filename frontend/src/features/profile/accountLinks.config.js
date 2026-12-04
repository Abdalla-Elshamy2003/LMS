import { ShieldCheck, BookOpen, CalendarDays, Bell, LifeBuoy, GraduationCap, QrCode } from 'lucide-react'

/** Shortcuts shown on the account page, per role: [path, label, icon]. */
export const ROLE_LINKS = {
  STUDENT: [['/app/learning', 'مساحة التعلّم', BookOpen], ['/app/schedule', 'جدولي', CalendarDays], ['/app/notifications', 'إشعاراتي', Bell], ['/app/support', 'الدعم', LifeBuoy]],
  PARENT: [['/app/family', 'متابعة الأبناء', GraduationCap], ['/app/schedule', 'جداول الأبناء', CalendarDays], ['/app/notifications', 'الإشعارات', Bell], ['/app/support', 'التواصل', LifeBuoy]],
  ASSISTANT: [['/app/assistant', 'مكتب اليوم والمهام', GraduationCap], ['/app/learning', 'استوديو المحتوى', BookOpen], ['/app/schedule', 'جدولي', CalendarDays], ['/app/support', 'تواصل الطلاب', LifeBuoy]],
  TEACHER: [['/app/learning', 'استوديو المحتوى', BookOpen], ['/app/schedule', 'جدولي', CalendarDays], ['/app/notifications', 'الإشعارات', Bell], ['/app/support', 'تواصل الطلاب', LifeBuoy]],
  CENTER_ADMIN: [['/app', 'لوحة السنتر', ShieldCheck], ['/app/center/scan', 'مسح الكارتات', QrCode], ['/app/center/students', 'الطلاب', GraduationCap], ['/app/center/attendance', 'الحضور والغياب', CalendarDays]],
}

export const DEFAULT_LINKS = [['/app', 'لوحة التحكم', ShieldCheck], ['/app/notifications', 'الإشعارات', Bell], ['/app/support', 'مركز التواصل', LifeBuoy]]
