import { SITE } from '../../../lib/seo'

/** Example cards shown only when the teacher switched on demo content; marked «نموذج تجريبي» with illustrative prices. */
export const SAMPLE_COURSES = [
  { id: 'demo-1', title: 'أسّس صح.. وانطلق بثقة', grade: 'الصف الأول الثانوي', description: 'الجبر وحساب المثلثات، من المفهوم الأول لحد حل المسألة بنفسك.', price: 300, discountPercent: 30, finalPrice: 210 },
  { id: 'demo-2', title: 'فكّ شفرة الرياضيات', grade: 'الصف الثاني الثانوي', description: 'نفهم العلاقات والدوال ونربط الأفكار بتدريبات متدرجة.', price: 350, discountPercent: 0, finalPrice: 350 },
  { id: 'demo-3', title: 'كل مسألة ليها مفتاح', grade: 'الصف الثالث الثانوي', description: 'التفاضل والتكامل بشكل منظّم، مع مراجعة على أهم الأفكار.', price: 400, discountPercent: 0, finalPrice: 400 },
  { id: 'demo-4', title: 'الهندسة بتتشاف مش بتتحفظ', grade: 'الصف الأول الإعدادي', description: 'المساحات والحجوم بالرسم والتخيّل قبل أي قانون.', price: 250, discountPercent: 20, finalPrice: 200 },
  { id: 'demo-5', title: 'الإحصاء والاحتمالات ببساطة', grade: 'الصف الثاني الإعدادي', description: 'من قراءة الجدول لحد حساب الاحتمال، خطوة خطوة.', price: 270, discountPercent: 0, finalPrice: 270 },
  { id: 'demo-6', title: 'أدواتك في الجبر والهندسة', grade: 'الصف الثالث الإعدادي', description: 'مراجعة شاملة تجمع كل أدوات السنة في مكان واحد.', price: 290, discountPercent: 15, finalPrice: 247 },
]

export const DEMO_LESSONS = [
  { title: 'الدالة مش مجرد قانون', tag: 'جبر', formula: 'ƒ(𝑥) = 2𝑥 + 3', text: 'الدالة زي ماكينة: بتدخل لها قيمة، فتطلع لك قيمة جديدة حسب قاعدة ثابتة. لو س = ٢، يبقى د(٢) = ٢ × ٢ + ٣ = ٧. جرّب بنفسك لما س = ٥!', answer: 'الإجابة: د(٥) = ١٣' },
  { title: 'المثلث بيحكيلك إيه؟', tag: 'هندسة', formula: 'a² + b² = c²', text: 'في المثلث القائم: مربع الوتر يساوي مجموع مربعي الضلعين الآخرين. لو الضلعان ٣ و٤، مربع الوتر = ٩ + ١٦ = ٢٥، يعني الوتر = ٥.', answer: 'جرّب: لو الضلعان ٦ و٨، الوتر = ١٠' },
  { title: 'أول خطوة في التفاضل', tag: 'تفاضل', formula: 'd/d𝑥 (𝑥²) = 2𝑥', text: 'المشتقة بتوصف معدل تغيّر الدالة. في د(س) = س²، المشتقة = ٢س. عند س = ٣، ميل المماس يساوي ٦.', answer: 'فكرة الدرس: المشتقة تربط الدالة بمعدل تغيّرها.' },
]

/** Default cover art, cycled by position for anything published without its own image. */
export const DEFAULT_COVERS = ['/images/course-1.jpg', '/images/course-2.jpg', '/images/course-3.jpg', '/images/course-4.jpg', '/images/course-5.jpg', '/images/course-6.jpg']

export const TRUST_POINTS = ['شرح خطوة بخطوة', 'تدريب على كل فكرة', 'تعلّم على راحتك']

export const STEPS = [
  ['اختار كورسك', 'دوس «اشترك» على الكورس اللي عايزه من الكورسات اللي فوق.'],
  ['اعمل حسابك في دقيقة', 'المادة وسنتك الدراسية والكورس بيتحددوا لوحدهم من الكورس اللي اخترته.'],
  ['ابدأ على طول', 'المجاني بيتفتح فوراً، والمدفوع بيتفتح أول ما المستر يأكّد التحويل. وأي كورس جديد لسنتك بيظهرلك لوحده.'],
]

export const faqFor = (name) => [
  { q: 'إزاي أعمل حساب وأشترك؟', a: 'دوس «اشترك» على الكورس اللي عايزه واعمل حسابك بالإيميل. الكورس المجاني بيتفتح على طول، والمدفوع بيظهر في لوحتك ومعاه طريقة الدفع. أول ما تحوّل، المستر يبعتلك كود أو يفعّله من عنده.' },
  { q: 'لو المستر نزّل كورس جديد لسنتي هعرف إزاي؟', a: 'هيظهرلك في لوحتك تحت «متاح لسنتك» ويوصلك إشعار، وتشترك فيه لوحده.' },
  { q: 'عندي حساب مع مدرس تاني، أعمل حساب جديد؟', a: `لأ. سجّل دخولك بنفس الإيميل ودوس «اشترك» على كورس مستر ${name}، هيتضاف لحسابك وتتنقل بين مدرسينك من «مدرسيني».` },
  { q: 'مش لاقي كورس اتفقت عليه، أعمل إيه؟', a: 'تواصل مع المستر يراجع إتاحة الكورس لحسابك، وبعدها حدّث صفحة كورساتك.' },
  { q: 'نسيت كلمة المرور؟', a: 'دوس «نسيت كلمة المرور؟» في صفحة الدخول وهيوصلك رابط على إيميلك.' },
]

export const aboutPoints = (subjectTheme) => [
  subjectTheme === 'history' ? 'نفهم الحدث والخريطة قبل ما نحفظ المعلومة' : 'نبسّط الفكرة قبل ما نحفظ القانون',
  'نحل مع بعض، وبعدها تجرّب بنفسك',
  'نربط الدروس ببعض في كل مراجعة',
]

/** Structured data for a teacher's page: the teacher as a Person, and each published course they offer. */
export function teacherJsonLd(data) {
  const p = data.profile
  const url = `${SITE.url}/t/${p.slug}`
  const person = {
    '@type': 'Person', '@id': `${url}#teacher`, name: p.name, url,
    ...(p.tagline ? { jobTitle: p.tagline } : {}),
    ...(p.aboutText || p.description ? { description: p.aboutText || p.description } : {}),
    ...(p.photoUrl ? { image: p.photoUrl } : {}),
    ...(p.subject ? { knowsAbout: p.subject } : {}),
  }
  const courses = (data.courses || []).map((c) => ({
    '@type': 'Course', name: c.title,
    ...(c.description ? { description: c.description } : {}),
    provider: { '@id': `${url}#teacher` },
  }))
  return { '@context': 'https://schema.org', '@graph': [person, ...courses] }
}
