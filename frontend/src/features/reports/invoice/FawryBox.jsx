import { AlertTriangle, CheckCircle2, Copy, MapPin, RefreshCw, Store } from 'lucide-react'
import { Spinner } from '../../../components/ui'
import PaymentIcon from '../../../components/payments/PaymentIcon'
import { fmtWhen, money, timeLeft } from '../../payments/invoices'
import { Step } from './InvoiceNotices'
import { useCopy } from './useCopy'

const FAWRY_PAY_CODE = '788'

/** A Fawry invoice: the reference code, how to pay it at an outlet, and the manual "check now". */
export default function FawryBox({ inv, now, busy, onCheck }) {
  const [copied, copy] = useCopy()
  const left = timeLeft(inv.expiresAt, now)
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50 p-5 text-center">
        <div className="flex items-center justify-center gap-2 text-sm font-extrabold text-ink-700"><PaymentIcon code="FAWRY" size={26} /> الرقم المرجعي لفوري</div>
        <p dir="ltr" className="mt-3 select-all break-all font-mono text-4xl font-black tracking-[0.18em] text-brand-900 sm:text-5xl">{inv.fawryCode}</p>
        <button type="button" onClick={() => copy(inv.fawryCode, 'code')} className="btn-soft mt-4 print:hidden">
          <Copy size={16} aria-hidden="true" /><span aria-live="polite">{copied === 'code' ? 'اتنسخ' : 'انسخ الكود'}</span>
        </button>
        <p className="mt-3 text-xs text-ink-600">
          صالح لحد <b className="text-ink-800">{fmtWhen(inv.expiresAt)}</b>{left && <span className="ms-1 font-bold text-amber-700">({left})</span>}
        </p>
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        <Step icon={MapPin} n="١" title="روح لأقرب فرع أو تاجر فوري" />
        <Step icon={Store} n="٢" title={<>قوله «فوري باي» كود <b dir="ltr" className="font-mono">{FAWRY_PAY_CODE}</b> وادّيله الرقم المرجعي</>} />
        <Step icon={CheckCircle2} n="٣" title={<>ادفع <b>{money(inv.total)}</b> — واشتراكك يتفعّل لوحده</>} />
      </ol>

      <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50 p-3.5 text-xs leading-6 text-amber-900">
        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
        <p>ادفع الكود ده <b>كاش عند تاجر فوري</b>. ما تدفعهوش من تطبيق فوري ولا من محفظة، ولا على مكنة Super Pay.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink-50 p-3.5 print:hidden">
        <p className="min-w-0 flex-1 basis-56 text-xs leading-6 text-ink-600">الصفحة دي بتتحدّث لوحدها. ساعات تأكيد فوري بيتأخر من نص ساعة لساعة بعد الدفع.</p>
        <button type="button" disabled={!!busy} onClick={onCheck} className="btn-primary w-full sm:w-auto">
          {busy === 'check' ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <><RefreshCw size={16} aria-hidden="true" />دفعت؟ اتأكد دلوقتي</>}
        </button>
      </div>
    </div>
  )
}
