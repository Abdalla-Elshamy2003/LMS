import { ArrowLeft, Mail, Phone, User } from 'lucide-react'
import { Skeleton } from '../../../components/ui'
import { PasswordField, SubmitButton, TextField } from '../fields'
import RegisterAlert from './RegisterAlert'

/** Step 1: who the student is. The password pair is skipped when the account is confirmed by an emailed code. */
export default function AccountStep({ reg }) {
  const { form, set, errorOf } = reg
  return (
    <form ref={reg.formRef} onSubmit={reg.goStep2} noValidate className="mt-6 space-y-4">
      <TextField label="الاسم الكامل" icon={User} required autoComplete="name" placeholder="اسمك الكامل"
        value={form.fullName} error={errorOf('fullName')} onChange={set('fullName')} />
      <TextField label="البريد الإلكتروني" icon={Mail} ltr required type="email" inputMode="email" autoComplete="email" spellCheck={false}
        placeholder="you@example.com" value={form.email} error={errorOf('email')} onChange={set('email')} />
      {reg.emailCodeLoading
        ? <Skeleton className="h-[72px] w-full" />
        : !reg.emailMode && (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
            <PasswordField label="كلمة المرور" required autoComplete="new-password" hint="10 أحرف على الأقل، فيها حروف وأرقام."
              value={form.password} error={errorOf('password')} onChange={set('password')} />
            <PasswordField label="تأكيد كلمة المرور" required autoComplete="new-password"
              value={form.confirmPassword} error={errorOf('confirmPassword')} onChange={set('confirmPassword')} />
          </div>
        )}
      <TextField label="رقم الهاتف" icon={Phone} ltr required type="tel" inputMode="tel" autoComplete="tel" placeholder="01xxxxxxxxx"
        value={form.phone} error={errorOf('phone')} onChange={set('phone')} />

      <RegisterAlert error={reg.error} conflict={reg.conflict} loginHref={reg.loginHref} />

      <SubmitButton>التالي <ArrowLeft size={18} aria-hidden="true" /></SubmitButton>
    </form>
  )
}
