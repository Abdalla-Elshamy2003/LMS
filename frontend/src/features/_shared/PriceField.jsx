import { Field } from '../../components/ui'

/**
 * A price with its own «مجاني» choice, so emptying the box never makes something free (see lib/price).
 * `value`: { price, free }; `onChange` gets the same shape.
 */
export default function PriceField({ value, onChange, label = 'السعر (ج.م)', error, className = '' }) {
  return (
    <Field label={label} error={error} className={className}>
      {(p) => (
        <div className="flex items-center gap-3">
          <input {...p} type="number" min="0" step="any" inputMode="decimal" dir="ltr" className="input min-w-0 flex-1" disabled={value.free}
            value={value.free ? '' : value.price} placeholder={value.free ? 'مجاني' : 'مثلاً 150'} onChange={(e) => onChange({ price: e.target.value, free: false })} />
          <label className="flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 text-sm font-semibold text-ink-700">
            <input type="checkbox" className="h-5 w-5" checked={value.free} onChange={(e) => onChange({ price: value.price, free: e.target.checked })} />مجاني
          </label>
        </div>
      )}
    </Field>
  )
}
