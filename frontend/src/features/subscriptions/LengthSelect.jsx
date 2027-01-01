import { Field } from '../../components/ui'
import { fmtMoney } from '../../lib/format'
import { monthsLabel } from '../../lib/subscriptions'
import { planLengths } from './planForm'

/** One of the lengths the plan is sold for, with its price. */
export default function LengthSelect({ plan, value, onChange, label = 'المدة', className = '' }) {
  return (
    <Field label={label} className={className}>
      {(p) => (
        <select {...p} className="input" value={value} onChange={(e) => onChange(Number(e.target.value))}>
          {planLengths(plan).map((l) => <option key={l.months} value={l.months}>{monthsLabel(l.months)}{l.price ? ` — ${fmtMoney(l.price)}` : ''}</option>)}
        </select>
      )}
    </Field>
  )
}
