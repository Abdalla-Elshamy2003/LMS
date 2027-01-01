import { PendingButton } from '../_shared'
import { priceForm, priceProblem, priceValue } from '../../lib/price'

/** A course's price, edited in its row. The save button appears only once it differs from the saved one. */
export default function PriceCell({ course, draft, pending, onChange, onSave }) {
  const value = draft ?? priceForm(course.price)
  const problem = priceProblem(value)
  const changed = draft !== undefined && priceValue(value) !== Number(course.price)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <input type="number" min="0" step="any" inputMode="decimal" dir="ltr" aria-label={`سعر ${course.title} بالجنيه`} className="input tabular w-24"
          disabled={value.free} placeholder={value.free ? 'مجاني' : ''} value={value.free ? '' : value.price} aria-invalid={changed && problem ? true : undefined}
          onChange={(e) => onChange({ price: e.target.value, free: false })} />
        <label className="flex min-h-[44px] cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink-700">
          <input type="checkbox" className="h-4 w-4" checked={value.free} aria-label={`${course.title} مجاني`}
            onChange={(e) => onChange({ price: value.price, free: e.target.checked })} />مجاني
        </label>
        {changed && <PendingButton type="button" pending={pending} disabled={!!problem} onClick={() => onSave(priceValue(value))} className="btn-soft">حفظ</PendingButton>}
      </div>
      {changed && problem && <p className="field-error" role="alert">{problem}</p>}
    </div>
  )
}
