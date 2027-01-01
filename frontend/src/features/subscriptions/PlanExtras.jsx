import { useId } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { fmtMoney } from '../../lib/format'
import { monthsLabel } from '../../lib/subscriptions'
import { Ltr } from '../_shared'

const MAX_EXTRAS = 6

/**
 * Other lengths at their own price for the whole period (e.g. 6 months for 500), next to the plan's main one.
 * `freeMonths(keep)` lists the lengths not taken yet, plus the row's own.
 */
export default function PlanExtras({ extras, errors = {}, canAdd, freeMonths, onAdd, onChange, onRemove }) {
  const titleId = useId()
  return (
    <div role="group" aria-labelledby={titleId} className="border-t border-ink-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={titleId} className="text-sm font-semibold text-ink-700">مدد تانية بسعر خاص <span className="font-normal text-ink-600">(الطالب يختار وهو بيدفع)</span></p>
        {extras.length < MAX_EXTRAS && canAdd && (
          <button type="button" onClick={onAdd} className="btn-ghost btn-sm"><Plus size={14} aria-hidden="true" />مدة</button>
        )}
      </div>
      {extras.length === 0 ? (
        <p className="mt-1 text-xs leading-relaxed text-ink-600">مثلاً ٦ شهور بسعر أقل من ٦ × سعر الشهر، عشان تشجّع الاشتراك الطويل.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {extras.map((x, i) => (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <select className="input w-32" value={x.months} onChange={(e) => onChange(i, 'months', Number(e.target.value))} aria-label="المدة">
                {freeMonths(x.months).map((m) => <option key={m} value={m}>{monthsLabel(m)}</option>)}
              </select>
              <input type="number" min="1" className="input w-32" value={x.price} onChange={(e) => onChange(i, 'price', e.target.value)}
                placeholder="السعر كله" aria-label="سعر المدة كلها بالجنيه" aria-invalid={errors[i] ? true : undefined} />
              <span className="text-xs text-ink-600">
                {Number(x.price) > 0 ? <>يعني <Ltr>{fmtMoney(Number(x.price) / x.months)}</Ltr> في الشهر</> : 'ج.م للمدة كلها'}
              </span>
              <button type="button" onClick={() => onRemove(i)} aria-label={`شيل مدة ${monthsLabel(x.months)}`}
                className="ms-auto grid h-11 w-11 place-items-center rounded-full text-ink-600 transition hover:bg-rose-50 hover:text-rose-700">
                <Trash2 size={16} aria-hidden="true" />
              </button>
              {errors[i] && <p className="field-error basis-full" role="alert">{errors[i]}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
