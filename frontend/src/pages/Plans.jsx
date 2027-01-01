import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, Info, Rocket, Send, ShieldCheck, Smartphone } from 'lucide-react'
import PageHero from '../components/marketing/PageHero'
import { reveal } from '../components/ui'
import { usePageMeta } from '../lib/seo'
import MarketingPage from '../features/marketing/MarketingPage'
import SectionHeading from '../features/marketing/SectionHeading'
import { INK_ORDER, INK_SOFT, INK_TILE } from '../features/marketing/inks'
import { BONUS_DAYS, REVENUE_SHARE } from '../features/platform-subscriptions/plans'
import { readApplication } from '../features/platform-subscriptions/applicationFlow'
import { usePlatformPlans } from '../features/platform-subscriptions/usePlatformPlans'
import PlanCatalogue from '../features/platform-subscriptions/components/PlanCatalogue'
import PlanGrid from '../features/platform-subscriptions/components/PlanGrid'
import PlanComparisonTable from '../features/platform-subscriptions/components/PlanComparisonTable'
import { PricingFootnote } from '../features/platform-subscriptions/components/PricingSection'

const SUBTITLE = `اختار الخطة المناسبة لحجمك — مدرس مستقل أو أكاديمية أو سنتر. أول دفعة مؤكدة بتاخد عليها ${BONUS_DAYS} يوم هدية.`

/** The manual subscription process, in the order the customer lives it. */
const STEPS = [
  { icon: Send, title: 'اختار خطتك', text: 'وابعت طلبك، وهتاخد رقم طلب وفاتورة تتابعهم.' },
  { icon: Smartphone, title: 'ادفع بـ InstaPay', text: 'لما تعليمات الدفع تظهر في صفحة متابعة طلبك.' },
  { icon: ShieldCheck, title: 'مراجعة الدفع', text: 'فريق دروس بيتأكد من وصول التحويل فعلياً.' },
  { icon: Rocket, title: 'تفعيل الحساب', text: `بعد الموافقة بس — وأول دفعة بشهر + ${BONUS_DAYS} يوم.` },
]

/** The four steps as numbered stops written in the logo inks, not a grid of cards. */
function HowItWorks() {
  return (
    <motion.ol {...reveal} className="grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
      {STEPS.map((step, i) => (
        <li key={step.title} className="flex gap-4 xl:block">
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${INK_TILE[INK_ORDER[i % INK_ORDER.length]]}`}><step.icon size={22} aria-hidden="true" /></span>
          <div className="xl:mt-4">
            <p className="text-xs font-bold text-ink-500">الخطوة {i + 1}</p>
            <h3 className="mt-1 font-display text-xl font-extrabold text-ink-900">{step.title}</h3>
            <p className="mt-1.5 max-w-xs text-[0.9375rem] leading-7 text-ink-600">{step.text}</p>
          </div>
        </li>
      ))}
    </motion.ol>
  )
}

/** Rental and sales are two different things; this keeps a reader from confusing the monthly plan with the revenue share. */
function RevenueShareNote() {
  return (
    <motion.div {...reveal} className="card flex items-start gap-4 p-5 sm:p-6">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${INK_SOFT.blue}`}><Info size={20} aria-hidden="true" /></span>
      <div>
        <h3 className="font-display text-lg font-extrabold text-ink-900">إيراد المبيعات منفصل عن الاشتراك</h3>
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
  const catalogue = usePlatformPlans()
  const [tracked] = useState(() => readApplication())
  usePageMeta({ title: 'خطط الاشتراك', description: SUBTITLE, path: '/plans' })
  return (
    <MarketingPage>
      <PageHero badge="أسعار واضحة · بدون مفاجآت" title="خطط" highlight="الاشتراك" subtitle={SUBTITLE} />

      <section className="mx-auto max-w-[82rem] space-y-20 px-5 pb-24 pt-14 sm:px-8 xl:px-10">
        <div>
          {tracked && (
            <p className="card mb-6 flex flex-wrap items-center justify-between gap-3 p-4 text-sm font-semibold text-ink-800">
              عندك طلب اشتراك متسجل من الجهاز ده.
              <Link to="/application-status" className="btn-soft btn-sm">متابعة الطلب</Link>
            </p>
          )}
          <span className="card inline-flex items-center gap-2 rounded-full py-1.5 pe-4 ps-1.5 text-sm">
            <span className="chip bg-brand-600 text-white">شهري</span>
            <span className="text-ink-600">الدفع الفعلي شهرياً عبر <span dir="ltr">InstaPay</span></span>
          </span>
          <PlanCatalogue resource={catalogue} className="mt-8">{(plans) => <PlanGrid plans={plans} className="mt-8" />}</PlanCatalogue>
          <PricingFootnote className="mt-6" />
        </div>

        {catalogue.data?.length > 0 && (
          <div>
            <SectionHeading title="قارن الخطط" />
            <PlanComparisonTable plans={catalogue.data} className="mt-8" />
            <p className="mt-4 text-xs text-ink-500 md:hidden">كل التفاصيل موجودة في الكروت فوق.</p>
          </div>
        )}

        <div>
          <SectionHeading title="إزاي تبدأ؟" />
          <div className="mt-8"><HowItWorks /></div>
        </div>

        <RevenueShareNote />

        <div>
          <Link to="/contact" className="btn-primary btn-lg">عندك سؤال؟ تواصل معنا <ArrowLeft size={18} aria-hidden="true" /></Link>
        </div>
      </section>
    </MarketingPage>
  )
}
