import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { reveal } from '../../../components/ui'
import SectionHead from '../../home/SectionHead'
import { BONUS_DAYS } from '../plans'
import { usePlatformPlans } from '../usePlatformPlans'
import PlanCatalogue from './PlanCatalogue'
import PlanGrid from './PlanGrid'

/** The plan footnote: the bonus is a one-time reward on the first confirmed payment, and nothing runs before payment review. */
export function PricingFootnote({ className = '' }) {
  return (
    <p className={`max-w-3xl text-xs leading-6 text-ink-500 ${className}`}>
      الأسعار بالجنيه المصري شهرياً. الـ{BONUS_DAYS} يوماً مكافأة على أول دفعة مؤكدة فقط (مرة واحدة)، وليست فترة تجريبية مجانية.
      لا يتم تفعيل أي حساب قبل مراجعة الدفع.
    </p>
  )
}

/**
 * The pricing section of the public home page, written like its neighbours: the heading stands alone at the start
 * edge, its one line of context under it, and the audience as a short handwritten note instead of a label above.
 */
export default function PricingSection() {
  const catalogue = usePlatformPlans()
  return (
    <section id="pricing" className="mx-auto max-w-[82rem] scroll-mt-24 px-5 pt-24 sm:px-8 sm:pt-32 xl:px-10">
      <motion.div {...reveal}>
        <SectionHead title="اختار الخطة اللي تكبر معاك">
          مدرس مستقل أو أكاديمية أو سنتر — ابدأ بخطة تناسب حجمك واترقّى وقت ما تحب. أول دفعة مؤكدة بتاخد عليها {BONUS_DAYS} يوم هدية.
        </SectionHead>
        <p className="marker-note mt-4 w-fit -rotate-2 text-lg text-grape-600">اشتراك المنصة للمدرسين والسناتر</p>
      </motion.div>
      <PlanCatalogue resource={catalogue} className="mt-12">{(plans) => <PlanGrid plans={plans} className="mt-12" />}</PlanCatalogue>
      <PricingFootnote className="mt-6" />
      <div className="mt-6">
        <Link to="/plans" className="btn-ghost">قارن الخطط بالتفصيل <ArrowLeft size={16} aria-hidden="true" /></Link>
      </div>
    </section>
  )
}
