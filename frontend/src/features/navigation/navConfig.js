import {
  Award, BarChart3, Bell, BookMarked, BookOpen, Building2, CalendarCheck, CalendarDays, ClipboardCheck, ClipboardList, CreditCard, DoorOpen,
  FileQuestion, GraduationCap, HeartHandshake, Inbox, Layers, LayoutDashboard, LogOut, MapPin, Megaphone, MessagesSquare,
  Banknote, Receipt, ScanLine, ShieldCheck, SlidersHorizontal, Trophy, UserCog, UserRound, UserX, Users, Wallet,
} from 'lucide-react'
import { ADMIN_ROLES } from '../../lib/roles'
import { canOpen } from './access'
import SubscriptionNavBadge from '../platform-subscriptions/components/SubscriptionNavBadge'

const ALL = 'ALL'

/**
 * Every menu entry exactly once: where it goes, what it is called, and which roles may see it.
 * The role lists are the access rules the app already had; sections below only decide grouping, so
 * reorganising the sidebar can never widen what a role is shown.
 */
const ITEMS = {
  dashboard: { group: 'home', description: 'أهم حاجة مطلوبة منك النهارده، ونظرة سريعة على كل حاجة.', to: '/app', end: true, label: 'الرئيسية', icon: LayoutDashboard, roles: ALL },
  assistantDesk: { group: 'home', description: 'حصص النهارده والمهام المطلوبة منك ومن مساعديك.', to: '/app/assistant', label: 'مكتب اليوم والمهام', icon: ClipboardCheck, roles: ['TEACHER', 'ASSISTANT'] },
  academy: { group: 'learning', description: 'صفحتك العامة وحسابات طلابك في مكان واحد.', to: '/app/academy', label: 'صفحة المستر وحسابات الطلاب', icon: UserRound, roles: [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT'] },
  bundles: { group: 'learning', description: 'الباقات اللي بتجمع أكتر من مدرس وطلابها.', to: '/app/bundles', label: 'باقات المدرسين', icon: Layers, roles: ADMIN_ROLES },
  control: { group: 'home', description: 'صورة كاملة للمنصة: المدرسين والطلاب والكورسات.', to: '/app/control', label: 'لوحة التحكم الكاملة', icon: ShieldCheck, roles: ADMIN_ROLES },
  blocks: { group: 'people', description: 'الحسابات الموقوفة وأسباب الإيقاف.', to: '/app/blocks', label: 'الحظر وإيقاف الحسابات', icon: UserX, roles: [...ADMIN_ROLES, 'TEACHER'] },
  centers: { group: 'people', description: 'السناتر المرتبطة بالمنصة وحساباتها.', to: '/app/centers', label: 'السناتر', icon: Building2, roles: ADMIN_ROLES },
  admins: { group: 'people', description: 'حسابات الإدارة وصلاحياتها.', to: '/app/admins', label: 'الأدمنز', icon: UserCog, roles: ['SUPER_ADMIN'] },
  centerScan: { group: 'people', description: 'امسح كارت الطالب لتسجيل دخوله أو خروجه.', to: '/app/center/scan', label: 'مسح الكارتات', icon: ScanLine, roles: ['CENTER_ADMIN'] },
  centerAttendance: { group: 'people', description: 'مين حضر ومين غاب في كل مجموعة.', to: '/app/center/attendance', label: 'الحضور والغياب', icon: CalendarCheck, roles: ['CENTER_ADMIN'] },
  centerTeachers: { group: 'people', description: 'مدرسين السنتر ومجموعاتهم ومواعيدها.', to: '/app/center/teachers', label: 'المدرسين والمجموعات', icon: GraduationCap, roles: ['CENTER_ADMIN'] },
  centerStudents: { group: 'people', description: 'بيانات طلاب السنتر وكارتاتهم.', to: '/app/center/students', label: 'الطلاب', icon: Users, roles: ['CENTER_ADMIN'] },
  centerCards: { group: 'people', description: 'جهّز كارتات الطلاب واطبعها.', to: '/app/center/cards', label: 'طباعة الكارتات', icon: CreditCard, roles: ['CENTER_ADMIN'] },
  centerAccounts: { group: 'money', description: 'تحصيل اليوم والمستحقات.', to: '/app/center/accounts', label: 'الحسابات', icon: Wallet, roles: ['CENTER_ADMIN'] },
  centerBooks: { group: 'learning', description: 'الكتب المتاحة والحجوزات وتسليمها.', to: '/app/center/books', label: 'الكتب والحجوزات', icon: BookMarked, roles: ['CENTER_ADMIN'] },
  centerSettings: { group: 'comms', description: 'بيانات السنتر وإعداداته.', to: '/app/center/settings', label: 'إعدادات السنتر', icon: SlidersHorizontal, roles: ['CENTER_ADMIN'] },
  myPackage: { group: 'learning', description: 'باقتك ومدرسينها وكورساتها.', to: '/app/my-package', label: 'باقتي', icon: Layers, roles: ['STUDENT'] },
  myPayments: { group: 'money', description: 'فواتيرك والمدفوع والمتبقي.', to: '/app/my-payments', label: 'مدفوعاتي', icon: Receipt, roles: ['STUDENT'] },
  // `badge` renders beside the label: the subscription's restricted status (grace / expired / suspended), when the server reports one.
  mySubscription: { group: 'money', description: 'اشتراكك في المنصة: الخطة والاستهلاك ومواعيد التجديد.', to: '/app/my-subscription', label: 'اشتراكي', icon: Wallet, roles: ['TEACHER', 'CENTER_ADMIN'], badge: SubscriptionNavBadge },
  settlements: { group: 'money', description: 'نصيبك من المبيعات والتسويات اللي اتحوّلت لك.', to: '/app/settlements', label: 'التسويات والأرباح', icon: Banknote, roles: ['TEACHER', 'CENTER_ADMIN'] },
  assistants: { group: 'people', description: 'حسابات مساعديك وصلاحياتهم.', to: '/app/assistants', label: 'المساعدون (إنشاء حساب)', icon: UserCog, roles: ['TEACHER'] },
  family: { group: 'home', description: 'مستوى كل ابن: درجاته وحضوره وآخر نشاط.', to: '/app/family', label: 'متابعة الأبناء', icon: HeartHandshake, roles: ['PARENT'] },
  familyFinance: { group: 'money', description: 'المدفوع والمتبقي لكل ابن.', to: '/app/family/finance', label: 'مصروفات الأبناء', icon: Wallet, roles: ['PARENT'] },
  learning: { group: 'learning', description: 'دروسك وفيديوهاتك وملفاتك، كورس بكورس.', to: '/app/learning', label: 'مساحة التعلّم', icon: BookOpen, roles: ['STUDENT', 'TEACHER', 'ASSISTANT', ...ADMIN_ROLES, 'CONTENT_MANAGER'] },
  schedule: { group: 'learning', description: 'مواعيد الحصص على مدار الأسبوع.', to: '/app/schedule', label: 'الجدول الدراسي', icon: CalendarDays, roles: ['STUDENT', 'PARENT', 'TEACHER', 'ASSISTANT', ...ADMIN_ROLES, 'CONTENT_MANAGER'] },
  students: { group: 'people', description: 'كل الطلاب، مستواهم وحضورهم وتواصلهم.', to: '/app/students', label: 'الطلاب', icon: Users, roles: [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT'] },
  staff: { group: 'people', description: 'المدرسين والفريق وصلاحياتهم.', to: '/app/staff', label: 'المدرسون والفريق', icon: GraduationCap, roles: ADMIN_ROLES },
  courses: { group: 'learning', description: 'الكورسات وفصولها ودروسها.', to: '/app/courses', label: 'الكورسات', icon: BookOpen, roles: ALL },
  gateLog: { group: 'people', description: 'سجل دخول وخروج الطلاب بالكارت.', to: '/app/gate-log', label: 'الدخول والخروج', icon: DoorOpen, roles: [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT'] },
  cardScanner: { group: 'people', description: 'اقرأ كارت الطالب بالكاميرا.', to: '/app/card-scanner', label: 'قارئ الكارتات', icon: ScanLine, roles: [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT'] },
  cards: { group: 'people', description: 'إصدار كارتات الطلاب وربطها.', to: '/app/cards', label: 'إصدار الكارتات', icon: CreditCard, roles: ADMIN_ROLES },
  places: { group: 'people', description: 'فروع الأكاديمية وقاعات كل فرع وسعتها.', to: '/app/places', label: 'الفروع والقاعات', icon: MapPin, roles: ADMIN_ROLES },
  reports: { group: 'assessment', description: 'تقارير الأداء جاهزة للطباعة.', to: '/app/reports', label: 'التقارير الدورية', icon: BarChart3, roles: [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT', 'STUDENT', 'PARENT'] },
  subscriptions: { group: 'money', description: 'أسعار الاشتراك وأكواد الدفع.', to: '/app/subscriptions', label: 'أسعار الاشتراك', icon: Wallet, roles: [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT'] },
  attendance: { group: 'people', description: 'سجل الحضور والغياب في كل حصة.', to: '/app/attendance', label: 'الحضور', icon: CalendarCheck, roles: [...ADMIN_ROLES, 'TEACHER', 'ASSISTANT', 'STUDENT'] },
  exams: { group: 'assessment', description: 'الامتحانات ونتايجها وتحليل الأسئلة.', to: '/app/exams', label: 'الامتحانات', icon: FileQuestion, roles: ['STUDENT', 'TEACHER', 'ASSISTANT', 'CONTENT_MANAGER', ...ADMIN_ROLES] },
  homework: { group: 'assessment', description: 'الواجبات والتسليم والتصحيح.', to: '/app/homework', label: 'الواجبات', icon: ClipboardList, roles: ['STUDENT', 'TEACHER', 'ASSISTANT', ...ADMIN_ROLES] },
  payments: { group: 'money', description: 'الفواتير والأقساط والتحصيل.', to: '/app/payments', label: 'المدفوعات', icon: Wallet, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN', 'ACCOUNTANT', 'ACADEMIC_MANAGER'] },
  certificates: { group: 'assessment', description: 'الشهادات الصادرة ورموز التحقق.', to: '/app/certificates', label: 'الشهادات', icon: Award, roles: ALL },
  leaderboard: { group: 'assessment', description: 'ترتيب الطلاب بالنقاط.', to: '/app/leaderboard', label: 'لوحة الشرف', icon: Trophy, roles: ALL },
  notifications: { group: 'comms', description: 'كل جديد يخصك، أول بأول.', to: '/app/notifications', label: 'الإشعارات', icon: Bell, roles: ALL },
  support: { group: 'comms', description: 'الاستفسارات والشكاوى وردودها.', to: '/app/support', label: 'الاستفسارات والشكاوى', icon: MessagesSquare, roles: ['STUDENT', 'PARENT', 'TEACHER', 'ASSISTANT', 'SUPPORT', ...ADMIN_ROLES] },
  community: { group: 'comms', description: 'نقاشات وأسئلة بين الطلاب والمدرسين.', to: '/app/community', label: 'المجتمع التعليمي', icon: MessagesSquare, roles: ALL },
  campaigns: { group: 'comms', description: 'رسائل جماعية للطلاب وأولياء الأمور.', to: '/app/campaigns', label: 'الحملات التسويقية', icon: Megaphone, roles: [...ADMIN_ROLES, 'SUPPORT'] },
  rules: { group: 'comms', description: 'قواعد التنبيهات التلقائية.', to: '/app/rules', label: 'محرّك التنبيهات', icon: SlidersHorizontal, roles: ADMIN_ROLES },
  leads: { group: 'comms', description: 'طلبات التواصل من الموقع.', to: '/app/leads', label: 'طلبات التواصل', icon: Inbox, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  audit: { group: 'comms', description: 'سجل بكل العمليات المهمة ومين عملها.', to: '/app/audit', label: 'سجل التدقيق', icon: ShieldCheck, roles: ['SUPER_ADMIN', 'BRANCH_ADMIN'] },
  profile: { group: 'comms', description: 'بياناتك وكلمة المرور.', to: '/app/profile', label: 'الملف الشخصي', icon: UserRound, roles: ALL },
  logout: { group: 'comms', description: '', action: 'logout', label: 'تسجيل الخروج', icon: LogOut, roles: ALL },
}

// «التسويات والأرباح» stays off the menu until the server has settlements to show (the page itself is ready).
const ACCOUNT = { id: 'account', title: 'الحساب', items: ['mySubscription', 'profile', 'logout'] }

/** What each kind of user sees, grouped by task. Only items the role may see are rendered; empty sections vanish. */
const LAYOUTS = {
  admin: [
    { id: 'main', title: 'الرئيسية', items: ['control', 'blocks', 'dashboard', 'reports'] },
    { id: 'platform', title: 'السناتر والأدمنز', items: ['centers', 'admins'] },
    { id: 'academic', title: 'الإدارة الأكاديمية', items: ['academy', 'subscriptions', 'bundles', 'students', 'staff', 'courses', 'learning', 'schedule'] },
    { id: 'assessment', title: 'المحتوى والتقييم', items: ['exams', 'homework', 'certificates', 'leaderboard'] },
    { id: 'operations', title: 'العمليات', items: ['attendance', 'gateLog', 'cardScanner', 'cards', 'places'] },
    { id: 'communication', title: 'التواصل والتسويق', items: ['notifications', 'support', 'community', 'campaigns', 'leads'] },
    { id: 'finance', title: 'المالية', items: ['payments'] },
    { id: 'system', title: 'النظام', items: ['rules', 'audit'] },
    ACCOUNT,
  ],
  teacher: [
    { id: 'overview', title: 'نظرة عامة', items: ['dashboard', 'assistantDesk', 'reports', 'schedule'] },
    { id: 'teaching', title: 'التدريس', items: ['academy', 'subscriptions', 'assistants', 'courses', 'learning', 'students'] },
    { id: 'assessment', title: 'التقييم', items: ['exams', 'homework', 'certificates'] },
    { id: 'students', title: 'متابعة الطلاب', items: ['attendance', 'gateLog', 'cardScanner', 'blocks', 'leaderboard'] },
    { id: 'communication', title: 'التواصل', items: ['notifications', 'support', 'community'] },
    ACCOUNT,
  ],
  student: [
    { id: 'overview', title: 'نظرة عامة', items: ['dashboard', 'reports'] },
    { id: 'learning', title: 'التعلّم', items: ['myPackage', 'learning', 'courses', 'schedule'] },
    { id: 'money', title: 'الاشتراك والدفع', items: ['myPayments'] },
    { id: 'assessment', title: 'التقييم', items: ['exams', 'homework', 'certificates'] },
    { id: 'activity', title: 'النشاط', items: ['attendance', 'leaderboard'] },
    { id: 'communication', title: 'التواصل', items: ['notifications', 'support', 'community'] },
    ACCOUNT,
  ],
  parent: [
    { id: 'overview', title: 'نظرة عامة', items: ['dashboard', 'family', 'reports', 'schedule'] },
    { id: 'finance', title: 'المالية', items: ['familyFinance'] },
    { id: 'learning', title: 'التعلّم', items: ['courses', 'certificates', 'leaderboard'] },
    { id: 'communication', title: 'التواصل', items: ['notifications', 'support', 'community'] },
    ACCOUNT,
  ],
  // A center sees only its own desk: none of the platform's course, exam or community screens.
  center: [
    { id: 'today', title: 'اليوم', items: ['dashboard', 'centerScan', 'centerAttendance'] },
    { id: 'center', title: 'السنتر', items: ['centerTeachers', 'centerStudents', 'centerCards'] },
    { id: 'money', title: 'الفلوس والكتب', items: ['centerAccounts', 'centerBooks'] },
    { id: 'settings', title: 'الإعدادات', items: ['centerSettings'] },
    ACCOUNT,
  ],
}

const LAYOUT_BY_ROLE = {
  STUDENT: 'student',
  PARENT: 'parent',
  TEACHER: 'teacher',
  ASSISTANT: 'teacher',
  CONTENT_MANAGER: 'teacher',
  CENTER_ADMIN: 'center',
}

/** Roles without their own layout (admins, accountant, support) share the admin one; item roles trim it to what they may see. */
export const layoutKeyFor = (role) => LAYOUT_BY_ROLE[role] || 'admin'
const layoutFor = (role) => LAYOUTS[layoutKeyFor(role)]

const canSee = (item, role) => item.roles === ALL || item.roles.includes(role)

/** The sidebar for a role: ordered sections of visible items, with empty sections dropped. */
export function buildNavigation(role) {
  return layoutFor(role)
    .map((section) => ({
      id: section.id,
      title: section.title,
      items: section.items
        .map((id) => ({ id, ...ITEMS[id] }))
        .filter((item) => canSee(item, role))
        .map(({ roles, ...item }) => item),
    }))
    .filter((section) => section.items.length > 0)
}

/** Whether a role has any business on a page: the menu's own rules, plus the detail pages behind it. */
export function mayOpenPage(pathname, role) {
  const own = role === 'CENTER_ADMIN' ? routeItems(buildNavigation(role)).map((item) => item.to) : null
  return canOpen(Object.values(ITEMS).filter((item) => item.to), pathname, role, own)
}

/** Pages about renting the platform and its sales share: for the owner of an academy or center, not its staff. */
export const OWNER_ONLY_ITEMS = ['mySubscription', 'settlements']

export const withoutItems = (sections, ids) => sections
  .map((section) => ({ ...section, items: section.items.filter((item) => !ids.includes(item.id)) }))
  .filter((section) => section.items.length > 0)

/** Navigable (route) items only, in display order - used for the page title and tests. */
export const routeItems = (sections) => sections.flatMap((s) => s.items).filter((item) => item.to)

/** The item for the current URL: an exact match, else the deepest route that prefixes it. */
export function currentItem(sections, pathname) {
  const items = routeItems(sections)
  return items.find((item) => item.to === pathname)
    || items
      .filter((item) => item.to !== '/app' && pathname.startsWith(`${item.to}/`))
      .sort((a, b) => b.to.length - a.to.length)[0]
    || null
}

/** The sidebar section holding the current page (its title labels the top bar), or null off-menu. */
export function currentSection(sections, item) {
  return item ? sections.find((section) => section.items.some((i) => i.id === item.id)) || null : null
}
