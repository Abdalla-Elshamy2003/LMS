import { CalendarClock, ChevronLeft } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { fmtDay, monthsLabel } from '../../lib/subscriptions'
import { METHOD_META } from '../../components/payments/PaymentIcon'
import { Ltr, Notice, PendingButton } from '../_shared'
import { SummaryRow } from './PaymentChoice'
import { money } from './invoices'

/** What the student is about to pay, when it starts and ends, and the one button that makes the invoice. */
export default function InvoiceSummary({ plan, option, method, fee, total, startsAfter, endsAround, pending, error, onCreate }) {
  const methodLabel = METHOD_META[method.code]?.label || method.name
  const feePercent = Number(method.feePercent)
  return (
    <div className="rounded-2xl bg-brand-50 p-5">
      <h4 className="font-display text-base font-bold text-ink-900">ملخص الفاتورة</h4>
      <dl className="mt-3 space-y-2 text-sm">
        <SummaryRow label={`اشتراك ${plan.label} — ${monthsLabel(option.months)}`} value={<Ltr>{money(option.price)}</Ltr>} />
        <SummaryRow label={`رسوم ${methodLabel}${feePercent > 0 ? ` (${fmtNum(feePercent)}٪)` : ''}`}
          value={fee > 0 ? <Ltr>{money(fee)}</Ltr> : 'مجاناً'} />
        <div className="border-t border-brand-200 pt-2">
          <SummaryRow label={<b className="text-ink-900">الإجمالي</b>}
            value={<Ltr className="font-display text-xl font-extrabold text-brand-800">{money(total)}</Ltr>} />
        </div>
      </dl>
      <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-ink-700">
        <CalendarClock size={16} aria-hidden="true" className="mt-1 shrink-0 text-brand-700" />
        <span>
          {startsAfter ? <>بيبدأ لما اشتراكك الحالي يخلص يوم <b>{fmtDay(startsAfter)}</b>،</> : <>بيبدأ أول ما الدفع يتأكد،</>}
          {' '}ويفضل شغال لحد حوالي <b>{fmtDay(endsAround)}</b>. بيفتحلك كل كورسات {plan.label}: اللي موجودة دلوقتي واللي المدرس هينزّلها في المدة دي.
          وقبل ما يخلص بيومين هيوصلك تنبيه عشان تجدّد.
        </span>
      </p>
      <Notice tone="danger" className="mt-3">{error}</Notice>
      <PendingButton type="button" pending={pending} onClick={onCreate} className="btn-primary btn-lg mt-4 w-full">
        {method.gateway ? 'اطلع كود فوري' : 'اعمل الفاتورة'}<ChevronLeft size={18} aria-hidden="true" />
      </PendingButton>
      <p className="mt-2 text-center text-xs text-ink-600">الفاتورة بتتحفظ في «مدفوعاتي» وتقدر ترجعلها في أي وقت.</p>
    </div>
  )
}
