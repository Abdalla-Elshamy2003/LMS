import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Info, Rocket, Send, ShieldCheck, Smartphone } from 'lucide-react'
import MarketingNav from '../components/marketing/MarketingNav'
import MarketingFooter from '../components/marketing/MarketingFooter'
import PageHero from '../components/marketing/PageHero'
import { BONUS_DAYS, REVENUE_SHARE } from '../features/platform-subscriptions/plans'
import PlanGrid from '../features/platform-subscriptions/components/PlanGrid'
import PlanComparisonTable from '../features/platform-subscriptions/components/PlanComparisonTable'
import { PricingFootnote } from '../features/platform-subscriptions/components/PricingSection'

const reveal = { initial: { opacity: 0, y: 20 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-40px' }, transition: { duration: 0.5, ease: 'easeOut' } }

/** The manual subscription process, in the order the customer lives it. */
const STEPS = [
  { icon: Send, title: 'اختار خطتك', text: 'من هنا أو من صفحة التواصل، وابعتلنا طلبك.' },
  { icon: Smartphone, title: 'ادفع بـ InstaPay', text: 'هنبعتلك تفاصيل التحويل، وتبعتلنا صورة الإيصال.' },
  { icon: ShieldCheck, title: 'مراجعة الدفع', text: 'فريق دروس بيتأكد من وصول التحويل فعلياً.' },
  { icon: Rocket, title: 'تفعيل الحساب', text: `بعد الموافقة بس — وأول دفعة بشهر + ${BONUS_DAYS} يوم.` },
]

function HowItWorks() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {STEPS.map((step, i) => (
        <motion.div key={step.title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }} className="card p-6 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow"><step.icon size={22} /></span>
          <p className="mt-4 text-xs font-bold text-brand-600">الخطوة {i + 1}</p>
          <h3 className="mt-1 text-lg font-black text-ink-800">{step.title}</h3>
          <p className="mt-2 text-sm leading-7 text-ink-500">{step.text}</p>
        </motion.div>
      ))}
    </div>
  )
}

/** Rental and sales are two different things; this keeps a reader from confusing the monthly plan with the revenue share. */
function RevenueShareNote() {
  return (
    <motion.div {...reveal} className="card flex items-start gap-4 p-6">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-600"><Info size={20} /></span>
      <div>
        <h3 className="font-black text-ink-800">إيراد المبيعات منفصل عن الاشتراك</h3>
        <p className="mt-2 text-sm leading-7 text-ink-600">
          الاشتراك الشهري في المنصة شيء، وإيراد بيع الكورسات للطلاب شيء تاني: من صافي التحصيلات المؤهلة للطلاب بعد رسوم الدفع
          والضرائب، <b>{REVENUE_SHARE.ownerPercent}% للمدرس أو السنتر</b> و<b>{REVENUE_SHARE.platformPercent}% لدروس</b>، وبتتسلّم عن طريق تسويات يدوية.
        </p>
      </div>
    </motion.div>
  )
}

/** Public plans page: the four plans, their comparison, how subscribing works and how sales revenue is shared. */
export default function Plans() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[#f6fbff] text-ink-800">
      <MarketingNav solid />
      <PageHero badge="أسعار واضحة · بدون مفاجآت" title="خطط" highlight="الاشتراك"
        subtitle={`اختار الخطة المناسبة لحجمك — مدرس مستقل أو أكاديمية أو سنتر. أول دفعة مؤكدة بتاخد عليها ${BONUS_DAYS} يوم هدية.`} />

      <section className="mx-auto max-w-7xl space-y-16 px-5 pb-24">
        <div>
          <div className="flex justify-center">
            <span className="card inline-flex items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-sm">
              <span className="chip bg-brand-600 text-white">شهري</span>
              <span className="text-ink-500">الدفع الفعلي شهرياً عبر <span dir="ltr">InstaPay</span></span>
            </span>
          </div>
          <PlanGrid className="mt-8" />
          <PricingFootnote className="mx-auto mt-6 max-w-3xl" />
        </div>

        <div>
          <h2 className="text-center text-2xl font-black text-ink-800 sm:text-3xl">قارن الخطط</h2>
          <PlanComparisonTable className="mt-8" />
          <p className="mt-4 text-center text-xs text-ink-400 md:hidden">كل التفاصيل موجودة في الكروت فوق.</p>
        </div>

        <div>
          <h2 className="text-center text-2xl font-black text-ink-800 sm:text-3xl">إزاي تبدأ؟</h2>
          <div className="mt-8"><HowItWorks /></div>
        </div>

        <RevenueShareNote />

        <div className="text-center">
          <Link to="/contact" className="btn-primary px-6 py-3 text-base">عندك سؤال؟ تواصل معنا <ArrowLeft size={18} /></Link>
        </div>
      </section>

      <MarketingFooter />
    </div>
  )
}
