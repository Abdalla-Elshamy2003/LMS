import PageHero from '../components/marketing/PageHero'
import Pinned from '../components/board/Pinned'
import { Circled } from '../components/board/MarkerStroke'
import { usePageMeta } from '../lib/seo'
import MarketingPage from '../features/marketing/MarketingPage'
import SectionHeading from '../features/marketing/SectionHeading'
import ClosingBand from '../features/marketing/ClosingBand'
import CheckList from '../features/marketing/CheckList'
import ClassroomFigure from '../features/marketing/ClassroomFigure'
import FlagshipFeature from '../features/marketing/FlagshipFeature'
import { FLAGSHIP, MORE_FEATURES, ROLES } from '../features/marketing/features.data'
import { INK_CHECK, INK_TILE } from '../features/marketing/inks'

export default function Features() {
  usePageMeta({
    title: 'المميزات',
    description: 'كل أدوات دروس في صفحة واحدة: توليد أسئلة بالذكاء الاصطناعي، حضور بـ QR ديناميكي، امتحانات محمية، تنبيهات واتساب لأولياء الأمور، مدفوعات وشهادات موثّقة.',
    path: '/features',
  })
  return (
    <MarketingPage>
      <PageHero title={<>منظومة تعليمية <Circled>متكاملة</Circled> بكل التفاصيل</>}
        subtitle="من تسجيل الطالب الأول لحد إصدار الشهادة، دروس بتدير كل خطوة في رحلة التعليم." />

      <section className="mx-auto max-w-6xl space-y-16 px-5 pb-20 pt-14 sm:space-y-24 sm:pb-28">
        {FLAGSHIP.map((feature, i) => <FlagshipFeature key={feature.title} feature={feature} flip={i % 2 === 1} />)}
      </section>

      <ClassroomFigure className="pb-20 sm:pb-28" />

      <section className="border-y border-ink-200 bg-ink-50/70 px-5 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <SectionHeading title="وكمان..." text="مميزات كتير تانية جاهزة من أول يوم" />
          <dl className="mt-10 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
            {MORE_FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex gap-4 border-t border-ink-200 py-5">
                <Icon size={22} className="mt-1 shrink-0 text-brand-600" aria-hidden="true" />
                <div>
                  <dt className="font-display text-lg font-bold text-ink-900">{title}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-ink-600">{desc}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-24">
        <SectionHeading title="لوحة تحكم مخصصة لكل دور" text="كل مستخدم يشوف بالظبط اللي يخصه، لا أكتر ولا أقل" />
        <div className="mt-12 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map(({ icon: Icon, magnet, tilt, role, points }) => (
            <div key={role}>
              <Pinned magnet={magnet} tilt={tilt} className="pinned-lift h-full p-6">
                <div className="flex items-center gap-3">
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${INK_TILE[magnet]}`}><Icon size={20} aria-hidden="true" /></span>
                  <h3 className="text-xl font-bold text-ink-900">{role}</h3>
                </div>
                <CheckList items={points} tone={INK_CHECK[magnet]} className="mt-5" />
              </Pinned>
            </div>
          ))}
        </div>
      </section>

      <ClosingBand title="عايز المميزات دي في مساحتك؟" text="اختار الخطة اللي تناسب عدد طلابك، وابعت طلبك من الموقع." />
    </MarketingPage>
  )
}
