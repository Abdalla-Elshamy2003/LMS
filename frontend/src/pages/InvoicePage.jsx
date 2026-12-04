import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Printer } from 'lucide-react'
import { ErrorState, Skeleton } from '../components/ui'
import { METHOD_META } from '../components/payments/PaymentIcon'
import { INVOICE_STATE } from '../features/payments/invoices'
import { useInvoice, printInvoice } from '../features/reports/invoice/useInvoice'
import InvoiceSheet from '../features/reports/invoice/InvoiceSheet'
import ChangeMethod from '../features/reports/invoice/ChangeMethod'

const UNKNOWN_STATE_TONE = 'bg-ink-100 text-ink-600 ring-ink-200'

/**
 * One invoice, laid out to print: who it's for, what it's for, the fee and the total — and how to pay it. A Fawry invoice
 * carries its reference code (paid at any Fawry outlet, confirmed by the gateway on its own); a wallet invoice shows the
 * number to transfer to, then the screenshot goes on WhatsApp or straight here. While open, it checks back every 20s.
 */
export default function InvoicePage() {
  const { id } = useParams()
  const invoice = useInvoice(id)
  const { inv, error, busy, flash } = invoice

  if (!inv) {
    return (
      <div className="mx-auto max-w-3xl">
        {error ? <div className="card"><ErrorState message={error} onRetry={invoice.reload} /></div> : <Skeleton className="h-[32rem] w-full rounded-3xl" />}
      </div>
    )
  }
  const state = INVOICE_STATE[inv.status] || { label: inv.status, tone: UNKNOWN_STATE_TONE }
  const label = METHOD_META[inv.method]?.label || inv.methodName

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/app/my-payments" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-ink-600 hover:text-brand-700"><ArrowRight size={16} aria-hidden="true" />مدفوعاتي</Link>
        <button type="button" onClick={printInvoice} className="btn-ghost"><Printer size={16} aria-hidden="true" />اطبع الفاتورة</button>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700 print:hidden">{error}</p>}
      {flash && <p role="status" className="rounded-2xl bg-brand-50 p-4 text-sm font-bold text-brand-800 print:hidden">{flash}</p>}
      {(inv.status === 'UNPAID' || inv.status === 'EXPIRED') && inv.planId && <ChangeMethod inv={inv} label={label} />}

      <InvoiceSheet inv={inv} state={state} label={label} open={invoice.open} now={invoice.now} busy={busy}
        onCheck={invoice.check} onRenew={invoice.renew}
        onReceiptSent={(data, message) => { invoice.setInv(data); invoice.setFlash(message) }} />

      {inv.status === 'UNPAID' && (
        <div className="text-center print:hidden">
          <button type="button" disabled={!!busy} onClick={invoice.cancel} className="min-h-[44px] px-4 text-sm font-bold text-ink-600 underline hover:text-rose-700">
            {busy === 'cancel' ? 'بيتلغي…' : 'إلغاء الفاتورة'}
          </button>
        </div>
      )}
    </div>
  )
}
