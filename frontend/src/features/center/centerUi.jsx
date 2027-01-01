import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { Spinner } from '../../components/ui'
import { fmtMoney } from '../../lib/format'

/** Money, codes and phones are left-to-right runs inside Arabic text: isolate them so they never reorder. */
export function Money({ value, className = '' }) {
  return <bdi dir="ltr" className={`tabular ${className}`}>{fmtMoney(Number(value || 0))}</bdi>
}

export function Code({ children, className = '' }) {
  return <bdi dir="ltr" className={`tabular font-mono ${className}`}>{children}</bdi>
}

export function Phone({ value, className = '' }) {
  return value ? <bdi dir="ltr" className={`tabular ${className}`}>{value}</bdi> : null
}

const NOTICE = {
  success: { box: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: CheckCircle2, role: 'status' },
  danger: { box: 'border-rose-200 bg-rose-50 text-rose-800', icon: AlertTriangle, role: 'alert' },
  warning: { box: 'border-amber-200 bg-amber-50 text-amber-800', icon: AlertTriangle, role: 'status' },
  info: { box: 'border-brand-200 bg-brand-50 text-brand-800', icon: Info, role: 'status' },
}

/** One line that says what just happened or what is wrong. The icon and the words carry it, not the colour. */
export function Notice({ tone = 'info', children, className = '' }) {
  const { box, icon: Icon, role } = NOTICE[tone] || NOTICE.info
  return (
    <div role={role} className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-sm font-semibold ${box} ${className}`}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** The outcome of the last write on a desk screen (see useDeskAction). */
export function ActionNotice({ notice, className = '' }) {
  return notice ? <Notice tone={notice.tone} className={className}>{notice.text}</Notice> : null
}

/** A form's submit button. In a Modal footer pass `form` with the form's id. */
export function SubmitButton({ pending, children, className = 'w-full', disabled = false, form }) {
  return (
    <button type="submit" form={form} disabled={pending || disabled} className={`btn-primary ${className}`}>
      {pending ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : children}
    </button>
  )
}

/** A two-state pill: scan mode, a day of the week, a period. `aria-pressed` says which is on. */
export function TogglePill({ pressed, onClick, icon: Icon, children }) {
  return (
    <button type="button" aria-pressed={pressed} onClick={onClick}
      className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-semibold transition duration-150 ${
        pressed ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-brand-400 hover:text-brand-800'}`}>
      {Icon && <Icon size={16} aria-hidden="true" />}{children}
    </button>
  )
}

const ICON_TONES = {
  neutral: 'text-ink-600 hover:bg-ink-100 hover:text-ink-900',
  danger: 'text-rose-700 hover:bg-rose-50',
}

/** An icon-only control: always named for assistive tech, always a full-size touch target. */
export function IconButton({ label, icon: Icon, tone = 'neutral', className = '', ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition duration-150 disabled:pointer-events-none disabled:opacity-50 ${ICON_TONES[tone] || ICON_TONES.neutral} ${className}`}>
      <Icon size={18} aria-hidden="true" />
    </button>
  )
}

const FIGURE = {
  neutral: 'bg-ink-50 text-ink-800',
  brand: 'bg-brand-50 text-brand-800',
  success: 'bg-emerald-50 text-emerald-800',
  warning: 'bg-amber-50 text-amber-800',
  danger: 'bg-rose-50 text-rose-800',
}

/** A small figure with its label, for a row of counts inside a block. */
export function Figure({ tone = 'neutral', value, label }) {
  return (
    <p className={`rounded-2xl px-3 py-3 text-center ${FIGURE[tone] || FIGURE.neutral}`}>
      <b className="block font-display text-2xl font-extrabold leading-tight">{value}</b>
      <span className="text-xs font-semibold">{label}</span>
    </p>
  )
}

const PAID = {
  true: 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  false: 'bg-amber-50 text-amber-800 hover:bg-amber-100',
}

/** A session's fee as a switch: "paid X" or "not yet X". Pressing it flips the state. «اتدفع», not «دفع»: «دفع» also reads as the verb "pay", so staff pressed it to collect and un-collected instead. */
export function PaidToggle({ paid, amount, unpaidSuffix = '', ...rest }) {
  return (
    <button type="button" aria-pressed={Boolean(paid)} title={paid ? 'اضغط لو الطالب لسه مدفعش' : 'اضغط لما تستلم الفلوس'} {...rest}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition duration-150 disabled:pointer-events-none disabled:opacity-50 ${PAID[Boolean(paid)]}`}>
      {paid ? <><CheckCircle2 size={15} aria-hidden="true" /> اتدفع</> : 'لسه'} <Money value={amount} />{!paid && unpaidSuffix}
    </button>
  )
}
