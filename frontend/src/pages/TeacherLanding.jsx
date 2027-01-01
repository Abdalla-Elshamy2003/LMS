import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowUpLeft } from 'lucide-react'
import { usePageMeta } from '../lib/seo'
import { pageTheme, themeFor } from '../lib/subjectThemes'
import { ErrorState, PageLoader } from '../components/ui'
import { useTeacherLanding } from '../features/marketing/teacher/useTeacherLanding'
import TeacherHeader, { TeacherBrand } from '../features/marketing/teacher/TeacherHeader'
import TeacherHero from '../features/marketing/teacher/TeacherHero'
import PlanList from '../features/marketing/teacher/PlanList'
import CourseSlider from '../features/marketing/teacher/CourseSlider'
import { AboutTeacher, DemoLessons, JourneySteps, PosterWall, SectionHead, TeacherFaq } from '../features/marketing/teacher/TeacherSections'
import { LessonDialog, PosterDialog } from '../features/marketing/teacher/TeacherDialogs'
import { sampleCourses, sampleLesson, teacherJsonLd } from '../features/marketing/teacher/teacherLanding.data'

const entryClass = 'btn-primary min-h-[44px] whitespace-nowrap px-4 text-xs sm:px-5 sm:text-sm'

/** A teacher's own public page: who they are, their prices by year, their courses and videos, and the way in. */
export default function TeacherLanding() {
  const { slug } = useParams()
  const { data, error, status, reload, asStudent, mine, seat, joining, joinError, clearJoinError, enter } = useTeacherLanding(slug)
  const [lesson, setLesson] = useState(null)
  const [poster, setPoster] = useState(null)
  const p = data?.profile
  usePageMeta({
    title: p ? [p.name, p.subject].filter(Boolean).join(' — ') : undefined,
    description: p?.description || p?.aboutText || undefined,
    image: p?.photoUrl || undefined,
    jsonLd: data ? teacherJsonLd(data) : undefined,
  })

  if (!data) {
    return (
      <div className="board grid min-h-screen place-items-center px-5" dir="rtl">
        {error
          ? status === 404
            // A wrong or retired link: retrying can't help, so say so and point somewhere useful.
            ? (
              <div className="max-w-md text-center">
                <h1 className="text-2xl font-extrabold text-ink-900">مفيش مدرس بالرابط ده</h1>
                <p className="mt-3 leading-8 text-ink-600">ممكن الرابط اتكتب غلط، أو المدرس غيّر رابط صفحته أو قفلها. اطلب الرابط الصح من المدرس، أو ادخل على حسابك لو مشترك.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3"><Link to="/" className="btn-primary">الصفحة الرئيسية</Link><Link to="/login" className="btn-ghost">تسجيل الدخول</Link></div>
              </div>
            )
            : <div className="text-center"><ErrorState message="صفحة المدرس غير متاحة حالياً. حاول مرة أخرى لاحقاً." onRetry={reload} /><Link to="/login" className="btn-ghost">دخول الإدارة</Link></div>
          : <div className="text-center"><PageLoader /><p className="text-ink-600">بنجهّز لك مساحة التعلّم…</p></div>}
      </div>
    )
  }

  const demo = p.demoContent
  const themeKey = pageTheme(p)
  const theme = themeFor(themeKey)
  // The worked examples are maths problems, so no other subject shows them.
  const demoLessons = demo && themeKey === 'math'
  // The teacher's promotional posters: the first one fronts the page, all of them get their own section.
  const posters = data.gallery || []
  const plans = data.plans || []
  // Courses and published videos share one slider — whichever the teacher adds shows up here.
  const videoCards = (data.videos || []).map((v, i) => ({ id: `video-${i}`, title: v.title, description: v.description, coverUrl: v.poster, year: v.category, isVideo: true, video: v }))
  const cards = [...data.courses, ...videoCards, ...(demo ? sampleCourses(themeKey) : [])]
  const home = slug ? `/t/${slug}` : '/'
  const login = `/login?academy=${encodeURIComponent(p.slug)}`
  const contact = p.phone ? `tel:${p.phone.replace(/[^+0-9]/g, '')}` : login
  const links = [
    ['#home', 'الرئيسية'], ['#about', 'عن المستر'], ['#courses', 'الكورسات'],
    ...(posters.length > 0 ? [['#gallery', 'إعلانات المستر']] : []),
    ...(demoLessons ? [['#lessons', 'جرّب الشرح']] : []),
    ['#faq', 'الأسئلة الشائعة'],
  ]
  const entry = asStudent
    ? <button type="button" onClick={() => enter()} disabled={joining || !mine} className={entryClass}>{seat ? 'ادخل على كورساتك' : 'انضم للمستر بحسابك'} <ArrowUpLeft size={16} aria-hidden="true" /></button>
    : <Link to={login} className={entryClass}>دخول الطالب <ArrowUpLeft size={16} aria-hidden="true" /></Link>

  return (
    <div className="board min-h-screen overflow-x-clip text-ink-900" dir="rtl">
      <TeacherHeader profile={p} home={home} links={links} action={entry} />
      <main>
        <TeacherHero profile={p} poster={posters[0]} theme={theme} demo={demoLessons} />

        <section id="courses" className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
          <SectionHead title="اختار خطوتك الجاية">
            شرح منظّم، وأفكار مترابطة، وتدريب يخليك {themeKey === 'history' ? 'تفهم الأحداث والخرائط وتجاوب بثقة.' : themeKey === 'math' ? 'تدخل على كل مسألة بثقة.' : 'تدخل الامتحان بثقة.'}
          </SectionHead>
          <PlanList plans={plans} courses={data.courses} slug={p.slug} onPick={asStudent ? enter : undefined} />
          {cards.length === 0
            ? <p className="ghost-cell p-10 text-center leading-relaxed">الكورسات الجديدة في الطريق. تواصل مع المستر لمعرفة تفاصيل الاشتراك.</p>
            : <CourseSlider items={cards} plans={plans} subject={p.subject} login={login}
                onPreview={(c, i) => setLesson(c.video || sampleLesson(themeKey, i))}
                enroll={(c) => `/register?academy=${encodeURIComponent(p.slug)}&course=${c.id}`}
                onPick={asStudent ? (c) => enter(c.id) : undefined} />}
          {demo && <p className="mt-4 text-center text-sm leading-relaxed text-ink-600">الكروت المعلّمة «نموذج تجريبي» أمثلة للعرض وأسعارها توضيحية. الاشتراك وإتاحة الكورسات الفعلية عن طريق المستر.</p>}
        </section>

        {posters.length > 0 && <PosterWall posters={posters} name={p.name} onOpen={setPoster} />}
        <AboutTeacher profile={p} theme={themeKey} photo={data.coverUrl || p.photoUrl} />
        {demoLessons && <DemoLessons onOpen={setLesson} />}
        <JourneySteps />
        <TeacherFaq name={p.name} />

        <section className="ink-field px-5 py-16 text-center sm:py-20">
          <h2 className="text-3xl font-extrabold sm:text-4xl">جاهز تبدأ وتفهمها صح؟</h2>
          <p className="mt-3 text-lg text-brand-100">{theme.closing} خطوة بسيطة دلوقتي، تفرق في رحلتك كلها.</p>
          <a href={contact} className="btn btn-lg mt-7 bg-white text-brand-800 hover:bg-brand-50">{p.phone ? 'تواصل مع المستر' : 'ادخل على حسابك'} <ArrowUpLeft size={20} aria-hidden="true" /></a>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-8">
        <TeacherBrand profile={p} to={home} />
        <p className="text-sm text-ink-600">
          © {new Date().getFullYear()} · مستر {p.name} · <Link to="/terms" className="underline hover:text-brand-700">الشروط</Link> · <Link to="/privacy" className="underline hover:text-brand-700">الخصوصية</Link> · <Link to="/refund" className="underline hover:text-brand-700">الاسترداد</Link>
        </p>
      </footer>

      {joinError && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-rose-700 px-5 py-3 text-sm font-semibold text-white shadow-float">
          {joinError}
          <button type="button" onClick={clearJoinError} className="min-h-[44px] shrink-0 px-2 underline">إغلاق</button>
        </div>
      )}
      <PosterDialog src={poster} name={p.name} onClose={() => setPoster(null)} />
      <LessonDialog lesson={lesson} onClose={() => setLesson(null)} />
    </div>
  )
}
