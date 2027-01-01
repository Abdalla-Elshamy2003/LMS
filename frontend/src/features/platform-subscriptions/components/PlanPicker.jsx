import { Field } from '../../../components/ui'
import { planPriceLabel } from '../plans'

/** An administrator's choice of plan; a plan priced by agreement also needs its monthly price. Controlled: `{ planKey, monthlyPrice }`. */
export default function PlanPicker({ plans, value, onChange, problems = {} }) {
  const plan = plans.find((p) => p.key === value.planKey)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="الخطة" required error={problems.planKey}>
        {(p) => (
          <select {...p} className="input" value={value.planKey} onChange={(e) => onChange({ planKey: e.target.value, monthlyPrice: '' })}>
            <option value="">اختار خطة</option>
            {plans.map((x) => <option key={x.key} value={x.key}>{x.name} · {planPriceLabel(x)}</option>)}
          </select>
        )}
      </Field>
      {plan?.custom && <AgreedPrice value={value.monthlyPrice} error={problems.monthlyPrice} onChange={(monthlyPrice) => onChange({ ...value, monthlyPrice })} />}
    </div>
  )
}

export function AgreedPrice({ value, error, onChange }) {
  return (
    <Field label="السعر المتفق عليه في الشهر (ج.م)" required error={error}>
      {(p) => <input {...p} dir="ltr" type="number" min="0" step="0.01" inputMode="decimal" className="input" value={value} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  )
}

/** What is missing from a choice, and the body the server takes: a price only ever goes with a plan that has none. */
export const planProblems = (plans, value) => {
  const plan = plans.find((p) => p.key === value.planKey)
  if (!plan) return { planKey: 'اختار الخطة.' }
  return plan.custom && !(Number(value.monthlyPrice) > 0) ? { monthlyPrice: 'اكتب السعر الشهري.' } : {}
}
export const planBody = (plans, value) => ({ planKey: value.planKey, ...(plans.find((p) => p.key === value.planKey)?.custom && { monthlyPrice: Number(value.monthlyPrice) }) })
