import { User, Building2, School, GraduationCap } from 'lucide-react'
import PageHero from '../components/marketing/PageHero'
import Pinned from '../components/board/Pinned'
import { Underlined } from '../components/board/MarkerStroke'
import { usePageMeta } from '../lib/seo'
import MarketingPage from '../features/marketing/MarketingPage'
import ClosingBand from '../features/marketing/ClosingBand'
import { INK_TILE } from '../features/marketing/inks'

/** Typical situations per kind of institution: how the platform answers each. Illustrative, not customer quotes. */
const SCENARIOS = [
  {
    icon: User, ink: 'blue', persona: 'المدرس المستقل',
    challenge: 'بيدي دروس خصوصية لعشرات الطلاب، ومتابعة الحضور والدرجات والواجبات بقت بتاخد وقت أكتر من التدريس نفسه.',
    outcome: 'مع دروس، بيسجّل حضوره بـ QR في ثواني، ويولّد أسئلة امتحان بالذكاء الاصطناعي في دقايق، وأولياء الأمور بيوصلهم تنبيه بالغياب والدرجات القليلة حسب القواعد اللي حددها.',
  },
  {
    icon: Building2, ink: 'mint', persona: 'مركز التدريب',
    challenge: 'بيدير كذا كورس وكذا مدرّس في نفس الوقت، وصعب يبقى عنده صورة واحدة واضحة لأداء كل الكورسات ومدى تحصيل الدفعات.',
    outcome: 'لوحة تحكم واحدة بتوريه كل الكورسات والمدرّسين والطلاب، مع متابعة مدفوعات وأقساط منظّمة، وتقارير أداء فورية لكل كورس.',
  },
  {
    icon: School, ink: 'grape', persona: 'المدرسة',
    challenge: 'محتاجة تدير فروع ومراحل دراسية مختلفة، مع صلاحيات مختلفة للمدير والمدرّس والمحاسب، وتواصل مستمر مع أولياء الأمور.',
    outcome: 'دعم كامل للفروع المتعددة وصلاحيات دقيقة لكل دور، مع تنبيهات لأولياء الأمور حسب قواعد الإدارة ولوحة تحكم مستقلة لكل واحد منهم يتابع منها أبناءه.',
  },
  {
    icon: GraduationCap, ink: 'sun', persona: 'الجامعة ومركز التأهيل',
    challenge: 'أعداد طلاب كبيرة، ومحتاجة نظام امتحانات آمن يمنع الغش، مع بنك أسئلة ضخم يصعب إدارته يدوياً.',
    outcome: 'بنك أسئلة مركزي مع توليد بالذكاء الاصطناعي لتوفير وقت إعداد الامتحانات، وامتحانات محمية برصد الخروج من الشاشة وترتيب عشوائي للأسئلة.',
  },
]

export default function SuccessStories() {
  usePageMeta({
    title: 'لمين دروس؟',
    description: 'من المدرس المستقل للجامعة الكبيرة: شوف إزاي دروس بتحل تحديات كل نوع مؤسسة تعليمية: حضور بـ QR، امتحانات محمية، ومتابعة أولياء الأمور.',
    path: '/success-stories',
  })
  return (
    <MarketingPage>
      <PageHero title={<>مصمّمة لكل <Underlined>أنواع المؤسسات</Underlined> التعليمية</>}
        subtitle="من المدرس المستقل للجامعة الكبيرة، شوف إزاي دروس بتحل تحديات كل نوع مؤسسة. دي أمثلة لمواقف شائعة، مش شهادات عملاء." />

      <section className="mx-auto max-w-6xl space-y-14 px-5 pb-20 pt-14 sm:space-y-20 sm:pb-28">
        {SCENARIOS.map(({ icon: Icon, ink, persona, challenge, outcome }, i) => (
          <article key={persona}>
            <div className="flex items-center gap-4">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${INK_TILE[ink]}`}><Icon size={24} aria-hidden="true" /></span>
              <h2 className="text-2xl font-extrabold text-ink-900 sm:text-3xl">{persona}</h2>
            </div>
            <div className="mt-6 grid items-start gap-6 md:grid-cols-2 md:gap-10">
              <div className="ghost-cell p-6">
                <h3 className="text-lg font-bold text-ink-900">التحدي</h3>
                <p className="mt-2 leading-loose text-ink-700">{challenge}</p>
              </div>
              <Pinned magnet={ink} tilt={i % 2 ? 0.9 : -0.9} className="pinned-lift p-6">
                <h3 className="text-lg font-bold text-ink-900">الحل مع دروس</h3>
                <p className="mt-2 leading-loose text-ink-700">{outcome}</p>
              </Pinned>
            </div>
          </article>
        ))}
      </section>

      <ClosingBand title="ابدأ مع دروس" text="شوف الخطط وأسعارها، واختار اللي يناسب شغلك." />
    </MarketingPage>
  )
}
