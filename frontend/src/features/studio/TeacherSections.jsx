import { Field, Section } from '../../components/ui'
import { PASSWORD_RULE } from '../control/control.config'
import { TextAreaField, TextField } from './fields'
import TeacherImage from './TeacherImage'

const GRID = 'grid gap-4 sm:grid-cols-2'

/** Who the teacher is and how they sign in. */
export function IdentitySections({ form, set, creating }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Section title="بيانات المدرس">
        <div className={GRID}>
          <TextField label="اسم المدرس" required value={form.name} onChange={set('name')} placeholder="مستر ..." maxLength={120} />
          <TextField label="المادة" required value={form.subject} onChange={set('subject')} placeholder="الكيمياء" maxLength={100} />
          <Field label="رابط صفحته" required hint={creating ? 'حروف إنجليزية صغيرة وأرقام وشرطات — مبيتغيرش بعد كده' : 'الرابط مبيتغيرش'}>
            {(p) => (
              <div className="flex items-center gap-2" dir="ltr">
                <span className="text-sm text-ink-500" aria-hidden="true">/t/</span>
                <input {...p} className="input" value={form.slug} onChange={set('slug')} placeholder="mr-name" disabled={!creating} maxLength={70} />
              </div>
            )}
          </Field>
          <TextField label="رقم التواصل" type="tel" dir="ltr" className="input text-end" value={form.phone} onChange={set('phone')} placeholder="01xxxxxxxxx" maxLength={25} />
        </div>
      </Section>

      <Section title="بيانات الدخول" description="اللي المدرس بيدخل بيها على لوحته.">
        <div className={GRID}>
          <TextField label="اسم المستخدم" required dir="ltr" value={form.username} onChange={set('username')} placeholder="mr.name" maxLength={50} autoComplete="off" />
          <TextField label={creating ? 'كلمة المرور' : 'كلمة مرور جديدة'} required={creating} dir="ltr" type="password"
            hint={creating ? PASSWORD_RULE : 'سيبها فاضية لو مش عايز تغيّرها'} value={form.password} onChange={set('password')} autoComplete="new-password" />
          <TextField wide label="الإيميل (اختياري)" hint="يقدر يدخل بيه بدل اسم المستخدم" dir="ltr" type="email"
            value={form.email} onChange={set('email')} placeholder="teacher@example.com" maxLength={120} />
        </div>
      </Section>
    </div>
  )
}

/** What students see on the teacher's public page, with the two pictures. */
export function PublicPageSection({ form, set, detail, files, onPickImage }) {
  return (
    <Section title="صفحته في الموقع" description="اللي بيظهر للطلاب في صفحة المدرس. أي خانة تسيبها فاضية هنكتبلها سطر مناسب من الاسم والمادة.">
      <div className={GRID}>
        <TextField label="اللقب والتخصص" value={form.tagline} onChange={set('tagline')} placeholder="مدرس الكيمياء للثانوية العامة" maxLength={150} />
        <TextField label="العنوان الرئيسي" value={form.headline} onChange={set('headline')} placeholder="الكيمياء مش حفظ.. الكيمياء فهم" maxLength={220} />
        <TextAreaField wide label="نص الترحيب" rows={3} value={form.description} onChange={set('description')} maxLength={1500} />
        <TextAreaField wide label="نبذة عن المدرس" rows={4} value={form.aboutText} onChange={set('aboutText')} maxLength={3000} />
      </div>
      <div className={`mt-5 ${GRID}`}>
        <TeacherImage label="صورة المدرس" shape="tall" current={detail?.photoUrl || ''} file={files.photo} onPick={(f) => onPickImage('photo', f)} />
        <TeacherImage label="صورة الغلاف" current={detail?.coverUrl || ''} file={files.cover} onPick={(f) => onPickImage('cover', f)} />
      </div>
    </Section>
  )
}
