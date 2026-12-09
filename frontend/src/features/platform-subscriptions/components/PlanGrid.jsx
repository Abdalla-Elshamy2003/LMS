import { PLANS } from '../plans'
import PlanCard from './PlanCard'

/** The four plan cards: one column on phones, two from `sm`, all four side by side from `xl`. */
export default function PlanGrid({ plans = PLANS, className = '' }) {
  return (
    <div className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-4 ${className}`}>
      {plans.map((plan) => <PlanCard key={plan.key} plan={plan} />)}
    </div>
  )
}
