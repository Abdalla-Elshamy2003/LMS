import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { yearKey } from '../../../lib/schoolYears'
import { monthsLabel, planLabel, planPrice } from '../../../lib/subscriptions'
import { SelectField, SubmitButton, TextField } from '../fields'
import RegisterAlert from './RegisterAlert'
import { EDUCATION_TYPES, priceOf } from './registerRules'

const LEGAL = 'font-semibold text-brand-700 underline hover:text-brand-900'
const COURSE_NOTE = { paid: 'bg-amber-50 text-amber-900', free: 'bg-emerald-50 text-emerald-800' }

/** What happens after signup with the chosen course: a paid one waits for the year's subscription, a free one opens. */
function courseNote(course, plan) {
  if (priceOf(course) <= 0) return 'الكورس مجاني وهيتفتحلك على طول بعد التسجيل.'
  return plan
    ? `هتطلب اشتراك ${planLabel(plan)}: ${planPrice(plan)}. أول ما المدرس يأكّد الدفع يتفتحلك كل كورسات السنة لمدة ${monthsLabel(plan.months)}، واللي هينزل بعدين كمان.`
    : 'هتطلب اشتراك السنة عند المدرس، ويتفتحلك كل كورساتها أول ما يأكّد الدفع.'
}

const courseOption = (course, grade) =>
  `${course.title}${course.year && !grade ? ` · ${course.year}` : ''} · ${priceOf(course) > 0 ? 'ضمن اشتراك السنة' : 'مجاني'}`

/** Step 2: the teacher, the school year and the course, mostly filled in from the link the student came from. */
export default function EnrollStep({ reg }) {
  const { form, set, errorOf, teacher, chosen, slug } = reg
  const [extraOpen, setExtraOpen] = useState(false)
  const noCourses = slug && form.grade && reg.visibleCourses.length === 0

  return (
    <form ref={reg.formRef} onSubmit={reg.submit} noValidate className="mt-6 space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr] sm:gap-3">
        {reg.fixedSlug
          ? <TextField label="المدرس" readOnly value={teacher?.name || ''} inputClassName="bg-ink-50" />
          : <TeacherSelect reg={reg} />}
        <TextField label="المادة" readOnly value={teacher?.subject || ''} placeholder="بتتحدد من المدرس" inputClassName="bg-ink-50" />
      </div>

      <SelectField label="السنة الدراسية" required value={form.grade} onChange={reg.setGrade} disabled={!slug} error={errorOf('grade')}
        hint={chosen?.year ? 'اتحددت من الكورس اللي اخترته.' : undefined}>
        <option value="">— اختار سنتك —</option>
        {reg.yearOptions.map((year) => <option key={yearKey(year)} value={year}>{year}</option>)}
      </SelectField>

      <div>
        <SelectField label={teacher ? `كورسات ${teacher.name}` : 'الكورس'} value={form.courseId} onChange={reg.setCourse} disabled={!slug}
          hint={noCourses ? 'مفيش كورسات لسنتك عند المدرس دلوقتي. أول ما ينزّل هتظهرلك في لوحتك.' : undefined}>
          <option value="">— من غير كورس دلوقتي —</option>
          {reg.visibleCourses.map((course) => <option key={course.id} value={course.id}>{courseOption(course, form.grade)}</option>)}
        </SelectField>
        {chosen && (
          <p role="status" className={`mt-2 rounded-xl px-3 py-2 text-xs leading-6 ${priceOf(chosen) > 0 ? COURSE_NOTE.paid : COURSE_NOTE.free}`}>
            {courseNote(chosen, reg.plan)}
          </p>
        )}
      </div>

      <details open={extraOpen || Boolean(errorOf('nationalId') || errorOf('guardianPhone'))} onToggle={(e) => setExtraOpen(e.currentTarget.open)}
        className="rounded-2xl border border-ink-200 bg-white px-4">
        <summary className="flex min-h-[48px] cursor-pointer items-center text-sm font-semibold text-ink-700">بيانات إضافية (اختياري)</summary>
        <div className="grid gap-4 pb-4 pt-1 sm:grid-cols-2 sm:gap-3">
          <SelectField label="نظام التعليم" value={form.educationType} onChange={set('educationType')}>
            {EDUCATION_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
          </SelectField>
          <TextField label="الرقم القومي" ltr inputMode="numeric" autoComplete="off" maxLength={14} placeholder="14 رقم"
            value={form.nationalId} error={errorOf('nationalId')} onChange={set('nationalId')} />
          <TextField label="اسم ولي الأمر" autoComplete="off" value={form.guardianName} onChange={set('guardianName')} />
          <TextField label="هاتف ولي الأمر" ltr type="tel" inputMode="tel" autoComplete="off" value={form.guardianPhone} error={errorOf('guardianPhone')} onChange={set('guardianPhone')} />
        </div>
      </details>

      <RegisterAlert error={reg.error} conflict={reg.conflict} loginHref={reg.loginHref} />

      <p className="text-xs leading-6 text-ink-600">
        بإنشاء الحساب انت موافق على <Link to="/terms" target="_blank" className={LEGAL}>الشروط والأحكام</Link> و<Link to="/privacy" target="_blank" className={LEGAL}>سياسة الخصوصية</Link> و<Link to="/refund" target="_blank" className={LEGAL}>سياسة الاسترداد</Link>. لو عندك أقل من 18 سنة، لازم ولي أمرك يكون موافق.
      </p>

      <div className="flex gap-2 pt-1">
        <button type="button" onClick={reg.backToAccount} disabled={reg.saving} className="btn-ghost btn-lg">رجوع</button>
        <SubmitButton pending={reg.saving} className="flex-1">
          {reg.emailMode ? 'متابعة لتأكيد الإيميل' : 'إنشاء الحساب'} <CheckCircle2 size={18} aria-hidden="true" />
        </SubmitButton>
      </div>
    </form>
  )
}

/** Every published teacher. If the list fails to load, say so and offer another try instead of an empty menu. */
function TeacherSelect({ reg }) {
  const { teachers } = reg
  return (
    <div>
      <SelectField label="المدرس" required value={reg.slug} onChange={reg.setTeacherSlug} error={reg.errorOf('teacher')}
        hint={teachers.loading ? 'بنحمّل المدرسين…' : undefined}>
        <option value="">— اختار المدرس —</option>
        {teachers.data.map((t) => <option key={t.slug} value={t.slug}>{t.name}{t.subject ? ` — ${t.subject}` : ''}</option>)}
      </SelectField>
      {teachers.error && (
        <p role="alert" className="field-error">
          {teachers.error} <button type="button" onClick={teachers.reload} className="font-bold text-brand-700 underline">إعادة المحاولة</button>
        </p>
      )}
    </div>
  )
}
