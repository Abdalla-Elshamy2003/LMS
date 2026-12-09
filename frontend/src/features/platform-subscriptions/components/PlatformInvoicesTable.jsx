import { fmtDate } from '../../../lib/format'
import { fmtPlanMoney, planByKey } from '../plans'
import { invoiceKind } from '../billing'
import { Unavailable } from './ApplicationPrimitives'
import InvoiceStateBadge from './InvoiceStateBadge'

/** A server amount, or the unavailable word. The frontend never adds amounts up. */
export const Money = ({ value }) => (typeof value === 'number' && Number.isFinite(value) ? <span dir="ltr">{fmtPlanMoney(value)}</span> : <Unavailable />)
export const DateOrUnavailable = ({ iso }) => (iso ? <>{fmtDate(iso)}</> : <Unavailable />)

/**
 * Platform rental invoices (plan fee + extra-student charge), shared by «اشتراكي» and the Super Admin billing tab.
 * Every figure is the server's; a missing one reads "غير متاح". `showOwner` adds the customer column for admins.
 * Selecting an invoice number opens its details via `onOpen`.
 */
export default function PlatformInvoicesTable({ invoices, showOwner = false, onOpen }) {
  const headers = ['رقم الفاتورة', ...(showOwner ? ['العميل'] : []), 'الفترة', 'الخطة', 'رسوم الخطة', 'الطلاب الإضافيون', 'الإجمالي', 'المرجع', 'التاريخ', 'حالة الدفع']
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] text-sm">
        <caption className="sr-only">فواتير اشتراك المنصة</caption>
        <thead>
          <tr className="bg-ink-50 text-xs text-ink-500">
            {headers.map((h) => <th key={h} scope="col" className="px-4 py-3 text-right font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => {
            const plan = planByKey(inv.planKey)
            const kind = invoiceKind(inv.kind)
            return (
              <tr key={inv.id} className="border-t border-ink-100 text-ink-700">
                <td className="px-4 py-3">
                  {onOpen
                    ? <button type="button" onClick={() => onOpen(inv)} className="font-mono text-brand-700 underline-offset-4 hover:underline" dir="ltr">{inv.number || `#${inv.id}`}</button>
                    : <span className="font-mono" dir="ltr">{inv.number || `#${inv.id}`}</span>}
                </td>
                {showOwner && <td className="px-4 py-3 font-bold text-ink-800">{inv.owner?.name || <Unavailable />}</td>}
                <td className="px-4 py-3">{inv.periodStart && inv.periodEnd ? <>{fmtDate(inv.periodStart)} - {fmtDate(inv.periodEnd)}</> : <Unavailable />}</td>
                <td className="px-4 py-3">
                  {plan ? <span dir="ltr">{plan.name}</span> : <Unavailable />}
                  {kind && <span className="block text-xs text-ink-400">{kind.label}</span>}
                </td>
                <td className="px-4 py-3"><Money value={inv.baseAmount} /></td>
                <td className="px-4 py-3">
                  <Money value={inv.extraStudentsCharge} />
                  {typeof inv.extraStudents === 'number' && inv.extraStudents > 0 && <span className="block text-xs text-ink-400">{inv.extraStudents} طالب إضافي</span>}
                </td>
                <td className="px-4 py-3 font-bold"><Money value={inv.total} /></td>
                <td className="px-4 py-3 font-mono text-xs" dir="ltr">{inv.reference || <Unavailable />}</td>
                <td className="px-4 py-3"><DateOrUnavailable iso={inv.submittedAt} /></td>
                <td className="px-4 py-3"><InvoiceStateBadge state={inv.paymentState} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
