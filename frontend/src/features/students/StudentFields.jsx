import { Field } from '../../components/ui'
import { GRADES } from '../../lib/format'

/** The fields every student form shares: name, school year, phone and school. */
export default function StudentFields({ form, errors, set }) {
  // Older records spell the year freely; whatever is stored stays a choice until someone changes it.
  const years = form.grade && !GRADES.includes(form.grade) ? [form.grade, ...GRADES] : GRADES
  return (
    <>
      <Field label="الاسم الكامل" required error={errors.fullName}>
        {(p) => <input {...p} className="input" value={form.fullName} onChange={set('fullName')} placeholder="مثال: أحمد محمد" autoComplete="off" />}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="الصف">
          {(p) => (
            <select {...p} className="input" value={form.grade} onChange={set('grade')}>
              <option value="">مش محدد</option>
              {years.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          )}
        </Field>
        <Field label="التليفون" error={errors.phone}>
          {(p) => <input {...p} className="input text-start" type="tel" inputMode="tel" dir="ltr" value={form.phone} onChange={set('phone')} placeholder="01xxxxxxxxx" autoComplete="off" />}
        </Field>
      </div>
      <Field label="المدرسة">{(p) => <input {...p} className="input" value={form.school} onChange={set('school')} autoComplete="off" />}</Field>
    </>
  )
}
