import { Field } from '../../components/ui'
import { MAX } from './teacherRules'

const LTR = 'input text-start'

/** The fields a teacher's account is made of, shared by adding and editing. `form` comes from useTeacherForm. */
export default function TeacherFields({ form, children, emailHint, emailRequired = true }) {
  const { bind, problems } = form
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="الاسم الكامل" required error={problems.fullName}>{(p) => <input {...p} {...bind('fullName')} maxLength={MAX.fullName} className="input" placeholder="أ. محمد أحمد" autoComplete="off" />}</Field>
        <Field label="اللقب">{(p) => <input {...p} {...bind('title')} maxLength={MAX.title} className="input" placeholder="خبير الرياضيات" />}</Field>
        <Field label="البريد الإلكتروني" required={emailRequired} hint={emailHint} error={problems.email}>
          {(p) => <input {...p} {...bind('email')} maxLength={MAX.email} className={LTR} type="email" dir="ltr" placeholder="teacher@example.com" autoComplete="off" />}
        </Field>
        <Field label="الهاتف" error={problems.phone}>
          {(p) => <input {...p} {...bind('phone')} className={LTR} type="tel" inputMode="tel" dir="ltr" placeholder="01xxxxxxxxx" autoComplete="off" />}
        </Field>
      </div>
      <Field label="المواد اللي بيدرّسها" hint="افصل بين المواد بعلامة ·">{(p) => <input {...p} {...bind('subjects')} maxLength={MAX.subjects} className="input" placeholder="الجبر · التفاضل" />}</Field>
      {children}
      <Field label="رابط الصورة (اختياري)" error={problems.photoUrl}>
        {(p) => <input {...p} {...bind('photoUrl')} maxLength={MAX.photoUrl} className={LTR} type="url" dir="ltr" placeholder="https://..." />}
      </Field>
      <Field label="نبذة">{(p) => <textarea {...p} {...bind('bio')} maxLength={MAX.bio} className="input" rows={2} placeholder="خبرة ونبذة عن المدرس" />}</Field>
    </>
  )
}
