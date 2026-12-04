import { ArrowLeft } from 'lucide-react'
import Pinned from '../../../components/board/Pinned'
import { Underlined } from '../../../components/board/MarkerStroke'
import FAQAccordion from '../../../components/marketing/FAQAccordion'
import CheckList from '../CheckList'
import { INK_ORDER, INK_TILE } from '../inks'
import { DEMO_LESSONS, STEPS, aboutPoints, faqFor } from './teacherLanding.data'

/** A section's heading with its one line of context beside it. */
export function SectionHead({ title, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
      <h2 className="text-3xl font-extrabold leading-tight text-ink-900 sm:text-4xl">{title}</h2>
      {children && <p className="max-w-md leading-relaxed text-ink-600">{children}</p>}
    </div>
  )
}

/** The teacher's promotional posters, pinned to the board; each opens larger. */
export function PosterWall({ posters, name, onOpen }) {
  return (
    <section id="gallery" className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
      <SectionHead title="قبل ما تبدأ.. اتفرّج">كل إعلانات المستر في مكان واحد. دوس على أي صورة عشان تكبّرها.</SectionHead>
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
        {posters.map((src, i) => (
          <Pinned as="button" key={src} type="button" magnet={INK_ORDER[i % INK_ORDER.length]} tilt={i % 2 ? 1.2 : -1.2}
            className="cursor-zoom-in p-1.5" onClick={() => onOpen(src)} aria-label={`تكبير إعلان ${i + 1}`}>
            <img src={src} alt={`إعلان مستر ${name} ${i + 1}`} loading="lazy" decoding="async" className="aspect-[1122/1402] w-full rounded-[10px] bg-ink-900 object-cover" />
          </Pinned>
        ))}
      </div>
    </section>
  )
}

/** Who the teacher is and how they teach. */
export function AboutTeacher({ profile: p, photo }) {
  return (
    <section id="about" className="border-y border-ink-200 bg-ink-50/70 px-5 py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="relative mx-auto w-full max-w-[22rem] lg:col-span-5">
          <Pinned magnet="mint" tilt={2} className="p-2.5">
            <img src={photo} alt={`مستر ${p.name}`} loading="lazy" decoding="async" className="aspect-square w-full rounded-[10px] bg-ink-100 object-cover" />
            <p className="marker-note px-2 pb-1 pt-3 text-center text-lg">الفهم الأول. الدرجات بتيجي بعده.</p>
          </Pinned>
        </div>
        <div className="lg:col-span-7">
          <h2 className="text-3xl font-extrabold leading-snug text-ink-900 sm:text-5xl sm:leading-snug">أهلاً، أنا <Underlined>مستر {p.name}</Underlined></h2>
          <p className="mt-6 max-w-[62ch] whitespace-pre-line text-lg leading-loose text-ink-700">{p.aboutText}</p>
          <CheckList items={aboutPoints(p.subjectTheme)} className="mt-6 [&_li]:text-base" />
          <a href="#courses" className="mt-6 inline-flex min-h-[44px] items-center gap-2 font-semibold text-brand-700 hover:underline">خلّينا نبدأ رحلتك سوا <ArrowLeft size={18} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  )
}

const LESSON_FIELDS = ['bg-brand-800 text-white', 'bg-mint-700 text-white', 'bg-grape-700 text-white']

/** Short worked examples a visitor can open and try (shown only with the teacher's demo content on). */
export function DemoLessons({ onOpen }) {
  return (
    <section id="lessons" className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
      <SectionHead title="جرّب تفهمها معانا">أمثلة تعليمية قصيرة للمعاينة. افتح أي كارت وجرّب تحل بنفسك.</SectionHead>
      <div className="grid gap-5 md:grid-cols-3">
        {DEMO_LESSONS.map((lesson, i) => (
          <button key={lesson.title} type="button" onClick={() => onOpen(lesson)} className="card-interactive overflow-hidden text-start">
            <span className={`grid h-36 place-items-center font-display text-2xl font-bold ${LESSON_FIELDS[i % LESSON_FIELDS.length]}`}><bdi dir="ltr">{lesson.formula}</bdi></span>
            <span className="block p-5">
              <span className="block text-xs font-semibold text-ink-600">{lesson.tag} · قراءة قصيرة</span>
              <span className="mt-1.5 block font-display text-xl font-bold text-ink-900">{lesson.title}</span>
              <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand-700">افتح المثال <ArrowLeft size={16} aria-hidden="true" /></span>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}

/** The three steps from picking a course to starting it. They happen in order, so they are numbered. */
export function JourneySteps() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
      <h2 className="text-3xl font-extrabold leading-snug text-ink-900 sm:text-4xl">من أول دخول.. لأول «أنا فهمتها!»</h2>
      <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
        {STEPS.map(([title, text], i) => (
          <li key={title} className="flex gap-4 md:flex-col">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full font-display text-2xl font-extrabold ${INK_TILE[INK_ORDER[i]]}`} aria-hidden="true">{(i + 1).toLocaleString('ar-EG')}</span>
            <div>
              <h3 className="text-xl font-bold text-ink-900">{title}</h3>
              <p className="mt-1.5 leading-relaxed text-ink-600">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function TeacherFaq({ name }) {
  return (
    <section id="faq" className="border-t border-ink-200 px-5 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-3xl font-extrabold leading-snug text-ink-900 sm:text-4xl">عندك سؤال؟ خلّينا نوضّحه.</h2>
        <p className="mb-8 mt-3 text-lg text-ink-600">كل حاجة تحتاج تعرفها عن دخولك للمنصة.</p>
        <FAQAccordion items={faqFor(name)} />
      </div>
    </section>
  )
}
