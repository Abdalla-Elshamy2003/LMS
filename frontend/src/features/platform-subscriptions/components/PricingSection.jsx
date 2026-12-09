import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, BadgeDollarSign } from 'lucide-react'
import { BONUS_DAYS } from '../plans'
import PlanGrid from './PlanGrid'

const reveal = { initial: { opacity: 0, y: 26 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' }, transition: { duration: 0.55, ease: 'easeOut' } }

/** The plan footnote: the bonus is a one-time reward on the first confirmed payment, and nothing runs before payment review. */
export function PricingFootnote({ className = '' }) {
  return (
    <p className={`text-center text-xs leading-6 text-ink-400 ${className}`}>
      الأسعار بالجنيه المصري شهرياً. الـ{BONUS_DAYS} يوماً مكافأة على أول دفعة مؤكدة فقط (مرة واحدة)، وليست فترة تجريبية مجانية.
      لا يتم تفعيل أي حساب قبل مراجعة الدفع.
    </p>
  )
}

/** The pricing section of the public home page, in the same chip / heading / lede pattern as its neighbours. */
export default function PricingSection() {
  return (
    <section id="pricing" className="mx-auto max-w-7xl scroll-mt-24 px-5 pt-24">
      <motion.div {...reveal} className="text-center">
        <span className="chip bg-brand-50 text-brand-700"><BadgeDollarSign size={14} /> اشتراك المنصة للمدرسين والسناتر</span>
        <h2 className="mt-4 text-3xl font-black sm:text-4xl">اختار الخطة اللي تكبر معاك</h2>
        <p className="mx-auto mt-3 max-w-2xl text-ink-500">
          مدرس مستقل أو أكاديمية أو سنتر — ابدأ بخطة تناسب حجمك واترقّى وقت ما تحب. أول دفعة مؤكدة بتاخد عليها {BONUS_DAYS} يوم هدية.
        </p>
      </motion.div>
      <PlanGrid className="mt-12" />
      <PricingFootnote className="mx-auto mt-6 max-w-3xl" />
      <div className="mt-6 text-center">
        <Link to="/plans" className="btn-ghost">قارن الخطط بالتفصيل <ArrowLeft size={16} /></Link>
      </div>
    </section>
  )
}
