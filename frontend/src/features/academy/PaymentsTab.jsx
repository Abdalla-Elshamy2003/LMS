import { Save } from 'lucide-react'
import { Field, Section } from '../../components/ui'
import CoursePaymentCodes from '../payments/CoursePaymentCodes'
import { PendingButton } from '../_shared'
import { PAYMENT_FIELDS } from './academy.config'
import { bindField } from './controls'

/** Manual payment numbers shown to students, then the subscription codes issued per course. */
export default function PaymentsTab({ form, setForm, courses, busy, assistant, onSave }) {
  return (
    <div className="space-y-6">
      {!assistant && (
        <Section title="طرق الدفع اليدوي"
          description="ديّ الأرقام اللي هتظهر للطالب في صفحة الدفع عشان يحوّل عليها. بعد ما تستلم التحويل، وّلد كوداً من قسم «أكواد الاشتراك» تحت وابعته للطالب، وبمجرد ما يكتبه هيتفتحله الكورس فوراً من غير بوابة دفع إلكتروني.">
          <form onSubmit={(e) => { e.preventDefault(); onSave() }} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {PAYMENT_FIELDS.map(({ key, label, max }) => (
                <Field key={key} label={label}>
                  {(p) => <input {...p} {...bindField(form, setForm, key)} dir="ltr" inputMode="tel" maxLength={max} className="input text-end" placeholder="01xxxxxxxxx" />}
                </Field>
              ))}
            </div>
            <Field label="ملاحظة تظهر للطالب (اختياري)">
              {(p) => <textarea {...p} {...bindField(form, setForm, 'paymentNote')} rows={2} maxLength={500} className="input resize-y" placeholder="مثال: اكتب اسمك في خانة الملاحظات عند التحويل" />}
            </Field>
            <PendingButton pending={busy} icon={Save}>حفظ طرق الدفع</PendingButton>
          </form>
        </Section>
      )}
      <CoursePaymentCodes courses={courses} />
    </div>
  )
}
