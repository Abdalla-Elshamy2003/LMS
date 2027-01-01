import { Target, Eye, Lightbulb, Gem, Heart, MapPin } from 'lucide-react'
import PageHero from '../components/marketing/PageHero'
import Pinned from '../components/board/Pinned'
import { Underlined } from '../components/board/MarkerStroke'
import { usePageMeta } from '../lib/seo'
import MarketingPage from '../features/marketing/MarketingPage'
import ClassroomFigure from '../features/marketing/ClassroomFigure'
import ClosingBand from '../features/marketing/ClosingBand'
import { INK_TILE } from '../features/marketing/inks'

const PURPOSE = [
  { icon: Target, magnet: 'blue', tilt: -1.2, title: 'مهمتنا', text: 'نمكّن كل معلم ومؤسسة تعليمية من تقديم أفضل تجربة تعلّم رقمية، بأدوات ذكية وتصميم يفهم احتياج السوق العربي.' },
  { icon: Eye, magnet: 'grape', tilt: 1, title: 'رؤيتنا', text: 'نكون المنصة اللي كل أكاديمية عربية تعتمد عليها لإدارة عملها التعليمي بالكامل، بسهولة واحترافية.' },
]

const VALUES = [
  { icon: Lightbulb, ink: 'sun', title: 'الابتكار', desc: 'بنبني حلول تناسب احتياج المدرّس الحقيقي، مش بس نقلّد الموجود.' },
  { icon: Gem, ink: 'blue', title: 'الجودة', desc: 'كل تفصيلة في المنصة بتتراجع وتتختبر قبل ما توصلك.' },
  { icon: Heart, ink: 'grape', title: 'التأثير', desc: 'كل ميزة بنبنيها هدفها إنها توفّر وقت المدرّس وتحسّن تجربة الطالب.' },
  { icon: MapPin, ink: 'mint', title: 'عربي أولاً', desc: 'مصممة من الأساس للغة العربية وRTL، مش ترجمة لنظام أجنبي.' },
]

export default function About() {
  usePageMeta({
    title: 'من نحن',
    description: 'قصة دروس: منظومة واحدة، عربية أولاً، تجمع إدارة الطلاب والحضور والامتحانات والواجبات ومتابعة أولياء الأمور والشهادات في مكان واحد.',
    path: '/about',
  })
  return (
    <MarketingPage>
      <PageHero title={<>دي <Underlined>نقلة</Underlined> في التعليم</>}
        subtitle="دروس صُممت لتكون شريكك التقني الكامل في إدارة رحلة التعليم، من أول تسجيل طالب لحد إصدار الشهادة." />

      <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-14 lg:grid-cols-12 lg:gap-16 lg:pb-24">
        <div className="lg:col-span-7">
          <h2 className="text-3xl font-extrabold text-ink-900">قصة دروس</h2>
          <div className="mt-5 max-w-[68ch] space-y-5 text-[17px] leading-loose text-ink-700">
            <p>
              بدأت فكرة دروس من ملاحظة بسيطة: المراكز التعليمية والمدارس في مصر والوطن العربي بتدير جزءاً كبيراً من عملها
              بطرق متفرقة: ورق، إكسل، مجموعات واتساب. وكل ده بياخد وقت ومجهود كان ممكن يتصرف على تطوير المحتوى ومتابعة الطلاب فعلياً.
            </p>
            <p>
              قررنا نبني منظومة واحدة متكاملة، عربية أولاً، تجمع كل حاجة محتاجها أي مؤسسة تعليمية في مكان واحد: من إدارة
              الطلاب والحضور، للامتحانات والواجبات، لمتابعة أولياء الأمور، وحتى الشهادات، بتجربة استخدام بسيطة واحترافية.
            </p>
          </div>
        </div>
        <div className="grid content-start gap-9 lg:col-span-5 lg:pt-3">
          {PURPOSE.map(({ icon: Icon, magnet, tilt, title, text }) => (
            <Pinned key={title} magnet={magnet} tilt={tilt} className="pinned-lift p-6 sm:p-7">
              <div className="flex items-center gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${INK_TILE[magnet]}`}><Icon size={20} aria-hidden="true" /></span>
                <h2 className="text-xl font-bold text-ink-900">{title}</h2>
              </div>
              <p className="mt-3 leading-relaxed text-ink-700">{text}</p>
            </Pinned>
          ))}
        </div>
      </section>

      <ClassroomFigure className="pb-16 lg:pb-24" />

      <section className="border-t border-ink-200 bg-ink-50/70 px-5 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl font-extrabold text-ink-900">قيمنا</h2>
          <dl className="mt-10 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {VALUES.map(({ icon: Icon, ink, title, desc }) => (
              <div key={title} className="flex gap-4">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${INK_TILE[ink]}`}><Icon size={20} aria-hidden="true" /></span>
                <div>
                  <dt className="font-display text-xl font-bold text-ink-900">{title}</dt>
                  <dd className="mt-1 max-w-[46ch] leading-relaxed text-ink-600">{desc}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <ClosingBand title="جاهز تبدأ رحلتك مع دروس؟" text="اختار الخطة اللي تناسب عدد طلابك، وابعت طلبك من الموقع." />
    </MarketingPage>
  )
}
