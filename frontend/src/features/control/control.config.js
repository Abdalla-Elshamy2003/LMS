import {
  Activity, BookOpen, Building2, FileText, ListChecks, GraduationCap, HandCoins, Layers, LayoutDashboard, Receipt, UserCog, Users, Wallet, Wrench,
} from 'lucide-react'

export const DEFAULT_TAB = 'overview'

/** The control center's sections, in order. `ownerOnly` sections show to a super admin only. */
export const TABS = [
  { key: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
  { key: 'payments', label: 'المدفوعات', icon: Wallet },
  // What teachers and centers pay Droos (platform rental and its invoices), distinct from student payments above.
  { key: 'platform-subscriptions', label: 'اشتراكات المنصة', icon: Receipt, ownerOnly: true },
  { key: 'platform-plans', label: 'خطط المنصة', icon: ListChecks, ownerOnly: true },
  { key: 'platform-billing', label: 'فواتير الاشتراكات', icon: FileText, ownerOnly: true },
  // The other direction: what Droos owes them from their own course sales.
  { key: 'settlements', label: 'التسويات', icon: HandCoins, ownerOnly: true },
  { key: 'teachers', label: 'المدرسين', icon: GraduationCap },
  { key: 'students', label: 'الطلاب', icon: Users },
  { key: 'courses', label: 'الكورسات والأسعار', icon: BookOpen },
  { key: 'packages', label: 'الباقات وأسعارها', icon: Layers },
  { key: 'centers', label: 'السناتر', icon: Building2 },
  { key: 'admins', label: 'الأدمنز', icon: UserCog, ownerOnly: true },
  { key: 'system', label: 'حالة النظام', icon: Activity },
  { key: 'tools', label: 'أدوات وإعدادات', icon: Wrench },
]

export const tabsFor = (role) => TABS.filter((t) => !t.ownerOnly || role === 'SUPER_ADMIN')

/** The detailed screens that already exist elsewhere in the app. */
export const QUICK_LINKS = [
  { to: '/app/reports', label: 'التقارير' },
  { to: '/app/payments', label: 'المدفوعات' },
  { to: '/app/leads', label: 'طلبات التواصل' },
  { to: '/app/staff', label: 'المدرسون والفريق' },
  { to: '/app/academy', label: 'صفحات المدرسين بالتفصيل' },
  { to: '/app/campaigns', label: 'الحملات' },
  { to: '/app/rules', label: 'التنبيهات' },
  { to: '/app/audit', label: 'سجل التدقيق' },
]

export const PASSWORD_RULE = '١٠ أحرف على الأقل، حروف وأرقام'
