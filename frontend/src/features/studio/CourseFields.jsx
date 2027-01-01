import { Field } from '../../components/ui'
import ImageUpload from '../../components/ImageUpload'
import { PriceField } from '../_shared'
import { TextAreaField, TextField } from './fields'
import { STAGES, YEARS_LIST_ID } from './studio.model'

/** The editable details of one course. `edit(key)` returns the change handler for that field. */
export default function CourseFields({ value, edit, setField, setPrice, teacherSubject }) {
  return (
    <>
      <TextField wide label="اسم الكورس" required value={value.title} onChange={edit('title')} placeholder="كيمياء — الباب الأول" maxLength={200} />
      <TextField label="السنة الدراسية" hint="اختار من القايمة أو اكتبها" list={YEARS_LIST_ID} value={value.grade} onChange={edit('grade')}
        placeholder="الصف الثالث الثانوي" maxLength={80} />
      <Field label="المرحلة">
        {(p) => (
          <select {...p} className="input" value={value.gradeLevel || ''} onChange={edit('gradeLevel')}>
            <option value="">—</option>
            {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
      </Field>
      <TextField label="المادة" hint={`لو سبتها فاضية: ${teacherSubject || 'مادة المدرس'}`} value={value.subject} onChange={edit('subject')} maxLength={100} />
      <div className="grid grid-cols-2 gap-3">
        <PriceField value={value} onChange={setPrice} className="col-span-2 sm:col-span-1" />
        <TextField label="الخصم %" type="number" min="0" max="100" dir="ltr" value={value.discountPercent} onChange={edit('discountPercent')} />
      </div>
      <TextAreaField wide label="وصف الكورس" rows={3} value={value.description} onChange={edit('description')} maxLength={5000} />
      <div className="sm:col-span-2">
        <p className="label">صورة الكورس</p>
        <ImageUpload value={value.coverUrl} label="رفع صورة الكورس" onChange={(url) => setField('coverUrl', url)} />
      </div>
    </>
  )
}
