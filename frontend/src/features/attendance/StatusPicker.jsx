import { MARKABLE, STATUS } from './attendance.config'

const ON = {
  success: 'border-emerald-600 bg-emerald-50 text-emerald-800',
  warning: 'border-amber-600 bg-amber-50 text-amber-900',
  danger: 'border-rose-600 bg-rose-50 text-rose-800',
  brand: 'border-brand-600 bg-brand-50 text-brand-800',
}
const OFF = 'border-ink-200 bg-white text-ink-600 hover:border-ink-400 hover:bg-ink-50'

/** One student's attendance status as four labelled toggle buttons. */
export default function StatusPicker({ name, value, onChange }) {
  return (
    <div role="group" aria-label={`حالة ${name}`} className="flex flex-wrap gap-1.5">
      {MARKABLE.map((key) => {
        const { label, tone, icon: Icon } = STATUS[key]
        const on = value === key
        return (
          <button key={key} type="button" aria-pressed={on} onClick={() => onChange(key)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-semibold transition-colors ${on ? ON[tone] : OFF}`}>
            <Icon size={15} aria-hidden="true" />{label}
          </button>
        )
      })}
    </div>
  )
}
