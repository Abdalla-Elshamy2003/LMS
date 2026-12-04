import { PendingButton } from '../_shared'

/** A course's price, edited in its row. The save button appears only once the number differs from the saved one. */
export default function PriceCell({ course, draft, pending, onChange, onSave }) {
  const changed = draft !== undefined && String(draft) !== String(course.price)
  return (
    <div className="flex items-center gap-1.5">
      <input type="number" min="0" inputMode="decimal" dir="ltr" aria-label={`سعر ${course.title} بالجنيه`} className="input tabular w-24"
        value={draft ?? course.price} onChange={(e) => onChange(e.target.value)} />
      {changed && <PendingButton type="button" pending={pending} onClick={onSave} className="btn-soft">حفظ</PendingButton>}
    </div>
  )
}
