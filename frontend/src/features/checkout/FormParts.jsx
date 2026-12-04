import { ArrowLeft, KeyRound, Lock, Mail, Phone, User } from 'lucide-react'
import { Field, Spinner } from '../../components/ui'

/** A labelled input with a leading icon (it stays at the page's start edge, also for LTR values), wired through the kit's Field for label, hint and error. */
export function IconField({ icon: Icon, label, hint, required, className = '', inputClassName = '', ...input }) {
  return (
    <Field label={label} hint={hint} required={required} className={className}>
      {(p) => (
        <div className="relative">
          <Icon size={18} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input {...p} {...input} className={`input ${input.dir === 'ltr' ? 'pe-11' : 'ps-11'} ${inputClassName}`} />
        </div>
      )}
    </Field>
  )
}

/** The one-time code the teacher or head office sends after confirming the transfer. */
export function CodeField({ label, hint, placeholder, value, onChange, autoFocus }) {
  return (
    <IconField icon={KeyRound} label={label} hint={hint} dir="ltr" autoComplete="off" autoCapitalize="characters" spellCheck={false}
      inputClassName="text-center font-mono text-base tracking-widest" value={value} onChange={onChange} placeholder={placeholder} autoFocus={autoFocus} />
  )
}

/** The fields a visitor fills to create their account while redeeming a code. */
export function AccountFields({ form, set, emailMode, gradePlaceholder }) {
  return (
    <>
      <IconField icon={User} label="الاسم الكامل" autoComplete="name" value={form.fullName} onChange={set('fullName')} placeholder="اسمك الكامل" />
      <IconField icon={Mail} label="البريد الإلكتروني" type="email" dir="ltr" inputClassName="text-start" autoComplete="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />
      {!emailMode && (
        <div className="grid gap-4 sm:grid-cols-2">
          <IconField icon={Lock} label="كلمة المرور" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="••••••••" hint="10 أحرف على الأقل، حروف وأرقام" />
          <IconField icon={Lock} label="تأكيد كلمة المرور" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set('confirmPassword')} placeholder="••••••••" />
        </div>
      )}
      <IconField icon={Phone} label="رقم الهاتف" type="tel" inputMode="tel" dir="ltr" inputClassName="text-end" autoComplete="tel" value={form.phone} onChange={set('phone')} placeholder="01xxxxxxxxx" />
      <Field label="الصف الدراسي (اختياري)">{(p) => <input {...p} className="input" value={form.grade} onChange={set('grade')} placeholder={gradePlaceholder} />}</Field>
    </>
  )
}

export function FormError({ message }) {
  if (!message) return null
  return <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{message}</p>
}

/** The single primary action of a checkout form. While the request runs it says so and cannot be pressed twice. */
export function SubmitButton({ pending, pendingLabel = 'جارٍ التفعيل…', disabled, children }) {
  return (
    <button type="submit" disabled={pending || disabled} aria-busy={pending || undefined} className="btn-primary btn-lg w-full">
      {pending ? <><Spinner className="h-5 w-5 border-white/40 border-t-white" /> {pendingLabel}</> : <>{children} <ArrowLeft size={18} aria-hidden="true" /></>}
    </button>
  )
}
