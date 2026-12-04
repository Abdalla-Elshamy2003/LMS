import { Link } from 'react-router-dom'
import { ArrowUpLeft } from 'lucide-react'
import { sameYear } from '../../../lib/schoolYears'
import { monthsLabel, perMonths } from '../../../lib/subscriptions'
import Money from '../../checkout/Money'

/** The teacher's prices by school year: one subscription opens the whole year. */
export default function PlanList({ plans, courses, slug, onPick }) {
  if (!plans.length) return null
  return (
    <ul className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {plans.map((plan) => {
        const first = courses.find((c) => sameYear(c.year, plan.year))
        const to = `/register?academy=${encodeURIComponent(slug)}${first ? `&course=${first.id}` : `&year=${encodeURIComponent(plan.year)}`}`
        const label = <>اشترك <ArrowUpLeft size={16} aria-hidden="true" /></>
        return (
          <li key={plan.id} className="card flex flex-col gap-1.5 p-5">
            <h3 className="text-lg font-bold text-ink-900">{plan.year}{plan.subject ? ` · ${plan.subject}` : ''}</h3>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <Money value={plan.finalPrice} className="font-display text-3xl font-extrabold text-ink-900" />
              <span className="text-sm font-semibold text-ink-600">{perMonths(plan.months)}</span>
              {plan.discountPercent > 0 && <del className="text-sm text-ink-500"><Money value={plan.price} /></del>}
            </p>
            <p className="text-sm leading-relaxed text-ink-600">كل كورسات السنة لمدة {monthsLabel(plan.months)}، واللي هينزل بعدين كمان.</p>
            {onPick
              ? <button type="button" onClick={() => onPick(first?.id)} className="btn-soft mt-2 self-start">{label}</button>
              : <Link to={to} className="btn-soft mt-2 self-start">{label}</Link>}
          </li>
        )
      })}
    </ul>
  )
}
