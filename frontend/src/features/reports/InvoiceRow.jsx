import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import PaymentIcon from '../../components/payments/PaymentIcon'
import { INVOICE_STATE, money } from '../payments/invoices'
import { fmtDay } from '../../lib/subscriptions'

const UNKNOWN_STATE_TONE = 'bg-ink-100 text-ink-600 ring-ink-200'

/** One invoice in a list: number, state, what it pays for and the total. Opens the invoice. */
export default function InvoiceRow({ inv }) {
  const state = INVOICE_STATE[inv.status] || { label: inv.status, tone: UNKNOWN_STATE_TONE }
  return (
    <Link to={`/app/my-payments/${inv.id}`} className="card-interactive flex items-center gap-3 p-4 sm:gap-4">
      <PaymentIcon code={inv.method} size={44} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <bdi dir="ltr" className="font-mono text-xs font-bold text-ink-600">{inv.number}</bdi>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${state.tone}`}>{state.label}</span>
        </div>
        <p className="mt-1 truncate text-sm font-bold text-ink-900">{inv.description}</p>
        <p className="mt-0.5 text-xs text-ink-500">{fmtDay(inv.createdAt)} · {inv.methodName}</p>
      </div>
      <div className="shrink-0 text-end">
        <p className="font-display text-base font-extrabold text-ink-900">{money(inv.total)}</p>
        {inv.status === 'UNPAID' && inv.fawryCode && <p className="text-[11px] font-bold text-brand-700">كود فوري جاهز</p>}
      </div>
      <ChevronLeft size={18} className="shrink-0 text-ink-400" aria-hidden="true" />
    </Link>
  )
}
