import { motion } from 'framer-motion'
import { reveal } from '../../../components/ui'
import { PLANS } from '../plans'
import PlanCard from './PlanCard'

/** The four plan cards: one column on phones, two from `sm`, all four side by side from `xl`. They come in once, in order. */
export default function PlanGrid({ plans = PLANS, className = '' }) {
  return (
    <div className={`grid gap-6 sm:grid-cols-2 xl:grid-cols-4 ${className}`}>
      {plans.map((plan, i) => (
        <motion.div key={plan.key} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }}>
          <PlanCard plan={plan} />
        </motion.div>
      ))}
    </div>
  )
}
