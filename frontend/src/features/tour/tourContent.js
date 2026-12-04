import { Bell, CircleHelp, Search } from 'lucide-react'

/**
 * What each kind of user is shown on first sign-in. A step either points at a sidebar entry (`nav`, an id
 * from navigation/navConfig) or at a named part of the shell (`target`), or stands alone (welcome, done).
 * Steps whose entry the role cannot see are dropped, so a tour never points at something that isn't there.
 * Keep every tour to six steps or fewer.
 */
const SHELL = {
  search: { target: 'search', icon: Search, title: 'دوّر على أي حاجة', body: 'اكتب اسم طالب أو كورس أو امتحان وروح له على طول. الاختصار: Ctrl + K.' },
  notifications: { target: 'notifications', icon: Bell, title: 'إشعاراتك هنا', body: 'أي جديد يخصك هيظهر على الجرس ده أول بأول.' },
  help: { target: 'tour-card', inSidebar: true, icon: CircleHelp, title: 'الجولة دي موجودة دايمًا', body: 'هنا تشوف وصلت لحد فين، وتكمّل الجولة أو تعيدها في أي وقت.' },
}

const TOURS = {
  student: {
    welcome: { title: 'أهلاً بيك في دروس', body: 'جولة سريعة في أقل من دقيقة تعرّفك كل حاجة مكانها فين.' },
    steps: [
      { nav: 'learning', title: 'مساحة التعلّم', body: 'دروسك وفيديوهاتك هنا. كمّل من آخر حتة وقفت عندها.' },
      { nav: 'exams', title: 'الامتحانات', body: 'الامتحانات المتاحة ليك ونتايجك بعد التصحيح.' },
      { nav: 'homework', title: 'الواجبات', body: 'سلّم واجبك وشوف ملاحظات المستر عليه.' },
      { nav: 'attendance', title: 'الحضور', body: 'سجل حضورك وغيابك في كل حصة.' },
      SHELL.notifications, SHELL.help,
    ],
  },
  parent: {
    welcome: { title: 'أهلاً بحضرتك في دروس', body: 'جولة قصيرة توضّح إزاي تتابع أولادك من مكان واحد.' },
    steps: [
      { nav: 'family', title: 'متابعة الأبناء', body: 'مستوى كل ابن: درجاته، حضوره، وآخر نشاط له.' },
      { nav: 'reports', title: 'التقارير الدورية', body: 'تقرير جاهز عن كل فترة تقدر تطبعه أو تحفظه.' },
      { nav: 'familyFinance', title: 'مصروفات الأبناء', body: 'المدفوع والمتبقي لكل ابن في مكان واحد.' },
      { nav: 'support', title: 'الاستفسارات والشكاوى', body: 'ابعت سؤالك أو ملاحظتك وتابع الرد عليها.' },
      SHELL.notifications, SHELL.help,
    ],
  },
  teacher: {
    welcome: { title: 'أهلاً بيك يا مستر', body: 'جولة سريعة على أهم الأماكن اللي هتشتغل منها كل يوم.' },
    steps: [
      { nav: 'assistantDesk', title: 'مكتب اليوم والمهام', body: 'حصص النهارده والمهام المطلوبة منك ومن مساعديك.' },
      { nav: 'courses', title: 'الكورسات', body: 'أضف كورس، رتّب الفصول والدروس، وارفع الفيديوهات.' },
      { nav: 'exams', title: 'الامتحانات', body: 'اعمل امتحان من بنك الأسئلة وتابع النتايج وتحليل كل سؤال.' },
      { nav: 'students', title: 'الطلاب', body: 'ملف كل طالب: درجاته، حضوره، ومستواه.' },
      SHELL.search, SHELL.help,
    ],
  },
  admin: {
    welcome: { title: 'أهلاً بيك في لوحة دروس', body: 'جولة سريعة على الأقسام الأساسية في إدارة المنصة.' },
    steps: [
      { nav: 'control', title: 'لوحة التحكم الكاملة', body: 'صورة شاملة للمنصة: المدرسين، الطلاب، والنشاط.' },
      { nav: 'students', title: 'الطلاب', body: 'سجّل طالب جديد أو افتح ملف أي طالب.' },
      { nav: 'staff', title: 'المدرسون والفريق', body: 'حسابات المدرسين والموظفين وصلاحياتهم.' },
      { nav: 'payments', title: 'المدفوعات', body: 'الفواتير والأقساط وتذكيرات السداد.' },
      { nav: 'reports', title: 'التقارير الدورية', body: 'تقارير الأداء جاهزة للطباعة.' },
      SHELL.search, SHELL.help,
    ],
  },
  center: {
    welcome: { title: 'أهلاً بيك في لوحة السنتر', body: 'جولة قصيرة على شغل السنتر اليومي.' },
    steps: [
      { nav: 'centerScan', title: 'مسح الكارتات', body: 'امسح كارت الطالب لتسجيل دخوله أو خروجه.' },
      { nav: 'centerAttendance', title: 'الحضور والغياب', body: 'مين حضر ومين غاب في كل مجموعة.' },
      { nav: 'centerStudents', title: 'الطلاب', body: 'بيانات طلاب السنتر وكارتاتهم.' },
      { nav: 'centerAccounts', title: 'الحسابات', body: 'تحصيل اليوم والمستحقات.' },
      SHELL.help,
    ],
  },
}

const DONE = { title: 'كده تمام', body: 'إنت جاهز. ابدأ من الرئيسية وهتلاقي أهم حاجة مطلوبة منك أول الصفحة.' }

/** Bump when a tour changes enough that people who finished the old one should see it again. */
export const TOUR_VERSION = 2

/**
 * The ordered steps for a layout, limited to the sidebar entries this role can actually see.
 * `navIcons` maps a menu item id to its icon, so a step shows the same icon the user will look for.
 */
export function buildTour(layoutKey, visibleNavIds, navIcons = {}) {
  const tour = TOURS[layoutKey] || TOURS.admin
  const steps = tour.steps
    .filter((step) => !step.nav || visibleNavIds.has(step.nav))
    .map((step) => (step.nav ? { ...step, target: `nav-${step.nav}`, inSidebar: true, icon: navIcons[step.nav] } : step))
  return [{ ...tour.welcome, kind: 'welcome' }, ...steps, { ...DONE, kind: 'done' }]
}
