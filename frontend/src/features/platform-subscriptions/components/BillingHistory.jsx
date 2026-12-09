import { useState } from 'react'
import { FileText, Info } from 'lucide-react'
import { UNAVAILABLE } from '../applications'
import { INVOICE_STATES, roleCopy } from '../subscription'
import { SectionCard, StatusChip } from './ApplicationPrimitives'
import PlatformInvoicesTable from './PlatformInvoicesTable'
import PlatformInvoiceDetails from './PlatformInvoiceDetails'

/**
 * Platform invoices and payment history. `invoices` is null while there is no endpoint (shown as unavailable),
 * an empty array when the owner has none yet. The legend explains each payment state without inventing rows.
 * Selecting an invoice opens its read-only details (plan fee, extra students, reference, dates, state).
 */
export default function BillingHistory({ role, invoices = null }) {
  const copy = roleCopy(role)
  const [open, setOpen] = useState(null)
  return (
    <SectionCard icon={FileText} title="الفواتير وسجل الدفع">
      {invoices == null ? (
        <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">سجل الفواتير {UNAVAILABLE} حالياً، ويظهر بعد ربط الواجهة الخلفية.</p>
      ) : invoices.length === 0 ? (
        <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">لا توجد فواتير بعد.</p>
      ) : (
        <PlatformInvoicesTable invoices={invoices} onOpen={setOpen} />
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-ink-400">حالات الدفع:</span>
        {Object.entries(INVOICE_STATES).map(([key, s]) => <StatusChip key={key} tone={s.tone}>{s.label}</StatusChip>)}
      </div>
      <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-ink-500"><Info size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {copy.separationNote}</p>
      <PlatformInvoiceDetails invoice={open} onClose={() => setOpen(null)} />
    </SectionCard>
  )
}
