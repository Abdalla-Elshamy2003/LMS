import { Brain, Sparkles, BarChart3 } from 'lucide-react'

/** Copy and constant data for the public home page. Facts only: nothing here may be invented. */

export const HERO = {
  lead: 'مدرسينك وكورساتك',
  joiner: 'في',
  key: 'مكان واحد',
  paragraph: 'اختار المستر، اشترك في كورسه، واتعلّم بفيديو محمي بيسألك أثناء الشرح، وامتحانات بتقرير نزاهة، وملخصات جاهزة بالذكاء الاصطناعي، وولي أمرك متابع كل خطوة.',
  primary: { label: 'استكشف المدرسين', href: '#teachers' },
  secondary: { label: 'عايز مساحة كمستر', to: '/contact' },
}

/** The kinds of items a student's day holds, shown as an example on the hero board. */
export const TODAY_SHEETS = [
  { text: 'فيديو: قوانين نيوتن', ink: 'blue', tilt: -1.4, done: true },
  { text: 'امتحان الكيمياء · ٣٠ دقيقة', ink: 'grape', tilt: 1.2 },
  { free: 'فاضي' },
  { text: 'حضور بالـ QR · حصة الأحياء', ink: 'mint', tilt: 1.8 },
  { text: 'واجب العربي · التسليم الخميس', ink: 'sun', tilt: -1 },
  { free: '' },
]

/** Live counters from GET /public/home → stats. A stat the API did not return is not rendered. */
export const STATS = [
  { key: 'teachers', label: 'مدرس' },
  { key: 'courses', label: 'كورس' },
  { key: 'students', label: 'طالب' },
]

export const PILLS = ['مساحة مستقلة لكل مستر', 'فيديو محمي ضد التحميل', 'أسئلة أثناء الفيديو', 'امتحانات بتقرير نزاهة', 'حضور وانصراف بالـ QR', 'ملخصات بالذكاء الاصطناعي', 'متابعة ولي الأمر', 'لوحة شرف ونقاط', 'واجبات وتصحيح', 'مدفوعات وأقساط']

/** What the platform does, grouped by who it serves. Each group is written under its own marker note. */
export const FEATURE_GROUPS = [
  {
    who: 'للمستر', ink: 'mint',
    items: [
      { title: 'كل مستر.. عالم لوحده', desc: 'صفحة باسمه، طلابه، كورساته، امتحاناته، وبنك أسئلته، معزولة 100% عن أي مستر تاني. الطالب اللي بيشترك معاه بيشوف حاجته هو بس.' },
      { title: 'امتحانات بتقرير نزاهة', desc: 'ترتيب عشوائي، ملء شاشة، رصد الخروج من الصفحة، حفظ تلقائي، تصحيح فوري، وأسئلة بالصور، وتحليل لكل سؤال بعد الامتحان.' },
      { title: 'حضور وانصراف بالـ QR', desc: 'المستر بيعمل سكان لكارت الطالب من تليفونه، والنظام يحدد دخول ولا خروج لوحده، وسجل كامل لولي الأمر.' },
      { title: 'اشتراكات ومدفوعات', desc: 'كورس مجاني يتفتح فوراً، ومدفوع يتفتح بعد الدفع. فواتير وأقساط وتذكيرات من غير ما حد يلحق حد.' },
    ],
  },
  {
    who: 'للطالب', ink: 'blue',
    items: [
      { title: 'فيديو محمي بجد', desc: 'مشاهدة داخل المنصة بس، جهاز واحد في نفس الوقت، علامة مائية بحساب الطالب، ورفض أي محاولة تحميل من برا المتصفح.' },
      { title: 'الفيديو بيسأل', desc: 'المستر بيحط سؤال عند دقيقة معينة، الفيديو يقف ويسأل الطالب وما يكمّلش غير لما يجاوب، واختبار قصير في آخر الدرس.' },
      { title: 'تحفيز بالنقاط ولوحة الشرف', desc: 'نقاط ومستويات وشارات على الحضور والتفوق، ولوحة شرف تخلّي الطالب عايز يرجع تاني.' },
    ],
  },
  {
    who: 'لولي الأمر', ink: 'sun',
    items: [
      { title: 'ولي الأمر شايف كل حاجة', desc: 'حساب خاص لولي الأمر يتابع منه الحضور والدرجات والواجبات لكل أبنائه، وتنبيهات تلقائية عند الغياب أو التراجع.' },
    ],
  },
]

export const AI = [
  { icon: Brain, title: 'ملخص الدرس في ثواني', desc: 'المستر يضغط زرار، والنظام يكتب ملخص واضح وأهم النقاط من شرح الدرس، ويظهر للطالب تحت الفيديو للمراجعة.' },
  { icon: Sparkles, title: 'توليد أسئلة جاهزة', desc: 'مادة + موضوع + مستوى صعوبة = أسئلة اختيار من متعدد أو صح/خطأ جاهزة، تراجعها وتعدّلها وتحفظها في البنك بضغطة.' },
  { icon: BarChart3, title: 'تحليل أداء الطالب', desc: 'نقاط قوة، نقاط ضعف، وتوصيات عملية لكل طالب، مبنية على حضوره ودرجاته وواجباته الفعلية، مش تخمين.' },
]

export const STUDENT_STEPS = [
  { n: '١', title: 'اختار مسترك', desc: 'من الكروت اللي فوق، افتح صفحة المستر وشوف كورساته وطريقته.' },
  { n: '٢', title: 'اشترك في كورس', desc: 'دقيقة واحدة وحسابك جاهز. الكورس المجاني يتفتح فوراً.' },
  { n: '٣', title: 'اتعلّم واتقيّم', desc: 'فيديو محمي، أسئلة أثناء الشرح، واجبات، امتحانات، ونقاط على كل خطوة.' },
]
export const TEACHER_STEPS = [
  { n: '١', title: 'مساحتك في دقايق', desc: 'صفحة باسمك ولينك خاص بيك، بتعدّل نصوصها وصورها بنفسك.' },
  { n: '٢', title: 'ارفع وجهّز', desc: 'فيديوهات محمية، أسئلة على الفيديو، بنك أسئلة، وامتحانات بتقرير نزاهة.' },
  { n: '٣', title: 'تابع طلابك', desc: 'حضور بالـ QR، درجات، تقارير، وولي الأمر بيتابع لوحده.' },
]

/** The two paths through the product, drawn one under the other. */
export const PATHS = [
  { who: 'للطالب', ink: 'blue', steps: STUDENT_STEPS },
  { who: 'للمستر', ink: 'mint', steps: TEACHER_STEPS },
]

export const PROTECTION = [
  'علامة مائية بحساب الطالب على الفيديو',
  'جهاز واحد لكل حساب أثناء المشاهدة',
  'مؤقّت وحفظ تلقائي أثناء الامتحان',
  'رصد الخروج من الشاشة وتقرير نزاهة',
  'رفض التحميل من خارج المتصفح',
  'تنبيه فوري لولي الأمر عند الغياب',
]

export const FAQ = [
  { q: 'هل بيانات كل مستر منفصلة فعلاً؟', a: 'أيوة. كل مستر عنده مساحة بياناتها مستقلة تماماً: طلابه وكورساته وامتحاناته وبنك أسئلته. لا مستر يشوف حاجة مستر تاني، ولا الطالب يشوف غير اللي مشترك فيه.' },
  { q: 'الطالب بيشترك إزاي؟', a: 'من صفحة المستر يضغط "اشترك"، يعمل حساب في دقيقة، والكورس المجاني يتفتح على طول. الكورس المدفوع يتفتح بعد إتمام الدفع.' },
  { q: 'الفيديو ممكن يتحمّل أو يتشارك؟', a: 'المشاهدة داخل المنصة بس، بجهاز واحد في نفس الوقت، وعلامة مائية بحساب الطالب على الشاشة. أي محاولة تحميل من برا المتصفح بتترفض.' },
  { q: 'إزاي بيتم الحضور والانصراف؟', a: 'كل طالب عنده كارت (QR أو RFID). المستر أو المشرف يعمل سكان من تليفونه، والنظام يسجّل دخول ولا خروج لوحده ويظهر في سجل ولي الأمر.' },
  { q: 'إيه اللي بيعمله الذكاء الاصطناعي بالظبط؟', a: 'يلخّص الدروس، يولّد أسئلة للبنك، ويحلّل أداء كل طالب بتوصيات. كله بيتراجع من المستر قبل ما يظهر للطلاب.' },
  { q: 'بيشتغل على الموبايل؟', a: 'أيوة، من المتصفح مباشرة بدون تثبيت، للطالب والمستر وولي الأمر.' },
]

/** schema.org FAQPage built from the same array the page renders. */
export const FAQ_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
}

/** Ink name → Tailwind classes, so sections never chain ternaries on colour. */
export const INK = {
  blue: { text: 'text-brand-600', bg: 'bg-brand-600', border: 'border-brand-600', soft: 'bg-brand-50', label: 'text-brand-700' },
  mint: { text: 'text-mint-400', bg: 'bg-mint-400', border: 'border-mint-400', soft: 'bg-mint-50', label: 'text-mint-700' },
  grape: { text: 'text-grape-500', bg: 'bg-grape-500', border: 'border-grape-500', soft: 'bg-grape-50', label: 'text-grape-700' },
  sun: { text: 'text-sun-400', bg: 'bg-sun-400', border: 'border-sun-400', soft: 'bg-sun-50', label: 'text-sun-700' },
}
export const INK_ORDER = ['blue', 'mint', 'grape', 'sun']
