import { useState } from 'react'
import { AlertTriangle, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { Field, Spinner } from '../../components/ui'

/** Start-side icon inside an input. An LTR input sits in an RTL form, so its own "end" is the form's start. */
const iconPad = (Icon, ltr) => (Icon ? (ltr ? 'pe-11' : 'ps-11') : '')

/** A labelled text input with an optional leading icon. `ltr` is for emails, phones and codes. */
export function TextField({ label, hint, error, required, icon: Icon, ltr = false, className, inputClassName = '', trailing, ...input }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(control) => (
        <div className="relative">
          {Icon && <Icon size={18} aria-hidden="true" className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-400" />}
          <input {...control} dir={ltr ? 'ltr' : undefined} {...input}
            className={`input ${iconPad(Icon, ltr)} ${ltr ? 'text-end' : ''} ${inputClassName}`} />
          {trailing}
        </div>
      )}
    </Field>
  )
}

/** A password input with its own show/hide switch. */
export function PasswordField({ label, hint, error, required, className, ...input }) {
  const [visible, setVisible] = useState(false)
  return (
    <TextField label={label} hint={hint} error={error} required={required} className={className} icon={LockKeyhole}
      type={visible ? 'text' : 'password'} inputClassName="pe-12" {...input}
      trailing={(
        <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible}
          aria-label={visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
          className="absolute inset-y-0 end-0 grid w-11 place-items-center rounded-xl text-ink-500 transition hover:text-ink-900">
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      )} />
  )
}

export function SelectField({ label, hint, error, required, className, children, ...select }) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(control) => <select {...control} {...select} className="input">{children}</select>}
    </Field>
  )
}

/** The form's main action. The label keeps its place while pending, so the button never changes width. */
export function SubmitButton({ pending = false, children, className = 'w-full', ...rest }) {
  return (
    <button type="submit" disabled={pending} aria-busy={pending || undefined} className={`btn-primary btn-lg relative ${className}`} {...rest}>
      <span className={`inline-flex items-center gap-2 ${pending ? 'invisible' : ''}`}>{children}</span>
      {pending && <span className="absolute inset-0 grid place-items-center"><Spinner className="h-5 w-5 border-white/40 border-t-white" /></span>}
    </button>
  )
}

const ALERT_TONES = {
  danger: 'border-rose-200 bg-rose-50 text-rose-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
}

/** A message about the whole form (a refused sign-in, a server error), announced when it appears. */
export function FormAlert({ tone = 'danger', icon: Icon = AlertTriangle, title, children, role = 'alert' }) {
  if (!children && !title) return null
  return (
    <div role={role} className={`flex gap-3 rounded-2xl border p-4 text-sm leading-7 ${ALERT_TONES[tone] || ALERT_TONES.danger}`}>
      <Icon size={20} aria-hidden="true" className="mt-1 shrink-0" />
      <div className="min-w-0">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className="whitespace-pre-line">{children}</div>}
      </div>
    </div>
  )
}
