import { BadgeCheck, CheckCircle2, Repeat2, Wallet } from 'lucide-react'
import { Money } from './centerUi'

/** How a scan ended, in words and a matching icon. The colour only backs them up. */
const OUTCOME = {
  recorded: { label: 'اتسجل الحضور', icon: BadgeCheck, logIcon: CheckCircle2, frame: 'border-emerald-300', band: 'bg-emerald-50', seal: 'bg-emerald-600', text: 'text-emerald-800' },
  repeated: { label: 'متسجل قبل كده', icon: Repeat2, logIcon: Repeat2, frame: 'border-brand-300', band: 'bg-brand-50', seal: 'bg-brand-600', text: 'text-brand-800' },
}
export const outcomeOf = (result) => (result.outcome === 'RECORDED' ? OUTCOME.recorded : OUTCOME.repeated)

/** The fee of a scanned session: collect it, or take a collection back. */
export function FeeControls({ result, onPaid }) {
  if (!(Number(result.amount) > 0)) return <span className="text-sm text-ink-600">الحصة دي من غير سعر</span>
  if (!result.paid) {
    return <button type="button" onClick={() => onPaid(true)} className="btn-primary"><Wallet size={17} aria-hidden="true" /> استلمت <Money value={result.amount} /></button>
  }
  return (
    <>
      <span className="chip min-h-[44px] bg-emerald-50 px-4 text-sm text-emerald-800"><CheckCircle2 size={16} aria-hidden="true" /> اتدفع <Money value={result.amount} /></span>
      <button type="button" onClick={() => onPaid(false)} className="btn-ghost">لسه مدفعش</button>
    </>
  )
}
