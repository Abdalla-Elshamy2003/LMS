import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { Spinner } from '../../components/ui'

const TONES = {
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: CheckCircle2, role: 'status' },
  danger: { box: 'border-rose-200 bg-rose-50 text-rose-800', icon: AlertTriangle, role: 'alert' },
  warning: { box: 'border-amber-200 bg-amber-50 text-amber-900', icon: AlertTriangle, role: 'status' },
  info: { box: 'border-brand-200 bg-brand-50 text-brand-900', icon: Info, role: 'status' },
}

/** An inline message about what just happened (saved, failed, heads-up). Renders nothing without children. */
export function Notice({ tone = 'info', children, className = '' }) {
  if (!children) return null
  const t = TONES[tone] || TONES.info
  return (
    <div role={t.role} className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${t.box} ${className}`}>
      <t.icon size={17} aria-hidden="true" className="mt-0.5 shrink-0" /><div className="min-w-0">{children}</div>
    </div>
  )
}

/** A button that shows it is working: disabled with a spinner while `pending`. Defaults to the form's submit. */
export function PendingButton({ pending = false, icon: Icon, children, className = 'btn-primary', type = 'submit', disabled, ...rest }) {
  return (
    <button type={type} disabled={pending || disabled} aria-busy={pending || undefined} className={className} {...rest}>
      {pending ? <Spinner className="h-4 w-4" /> : Icon && <Icon size={16} aria-hidden="true" />}{children}
    </button>
  )
}

/** Money, phone numbers and codes keep their left-to-right order inside Arabic text. */
export function Ltr({ children, className = '' }) {
  return <bdi dir="ltr" className={`tabular ${className}`}>{children}</bdi>
}
