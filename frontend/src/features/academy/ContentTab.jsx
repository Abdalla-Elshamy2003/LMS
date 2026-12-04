import { Save } from 'lucide-react'
import { Field } from '../../components/ui'
import { PendingButton } from '../_shared'
import { CONTENT_FIELDS } from './academy.config'
import { CheckField, bindField } from './controls'
import SubjectThemePicker from './SubjectThemePicker'
import ContentImages from './ContentImages'

/** The public page's texts, look and visibility, with its pictures alongside. */
export default function ContentTab({ form, setForm, busy, assistant, onSave, onUpload, onAddPoster, onSaveGallery }) {
  const check = (key) => ({ checked: form[key], onChange: (value) => setForm((f) => ({ ...f, [key]: value })) })
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
      <form onSubmit={(e) => { e.preventDefault(); onSave() }} className="card space-y-5 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          {CONTENT_FIELDS.map(({ key, label, max, required, wide, multiline, ltr }) => (
            <Field key={key} label={label} required={required} className={wide ? 'sm:col-span-2' : ''}>
              {(p) => (multiline
                ? <textarea {...p} {...bindField(form, setForm, key)} rows={4} maxLength={max} className="input resize-y" />
                : <input {...p} {...bindField(form, setForm, key)} maxLength={max} className="input text-start" dir={ltr ? 'ltr' : undefined} />)}
            </Field>
          ))}
        </div>
        <SubjectThemePicker form={form} setForm={setForm} />
        <div className="space-y-1">
          <CheckField label="كتابة العنوان الرئيسي كلمة كلمة" {...check('typingEffect')}
            hint="العنوان بيظهر للزائر كأن حد بيكتبه قدامه دلوقتي. اقفلها لو عايز العنوان يظهر كامل على طول." />
          <CheckField label="عرض النماذج التجريبية" {...check('demoContent')}
            hint="كروت كورسات وأمثلة شرح واضحة كعينات للعرض. يمكن إخفاؤها عند إضافة المحتوى الحقيقي." />
          <CheckField label="إظهار صفحة المستر للزوار" {...check('published')} disabled={assistant} />
        </div>
        <PendingButton pending={busy} icon={Save}>حفظ التغييرات</PendingButton>
      </form>
      <ContentImages form={form} busy={busy} onUpload={onUpload} onAddPoster={onAddPoster} onSaveGallery={onSaveGallery} />
    </div>
  )
}
