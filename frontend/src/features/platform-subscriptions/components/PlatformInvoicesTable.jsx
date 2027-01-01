import { fmtDate } from '../../../lib/format'
import { findPlan, fmtPlanMoney } from '../plans'
import { invoiceKind } from '../billing'
import { Unavailable } from './ApplicationPrimitives'
import InvoiceStateBadge from './InvoiceStateBadge'

/** A server amount, or the unavailable word. The frontend never adds amounts up. */
export const Money = ({ value }) => (typeof value === 'number' && Number.isFinite(value) ? <bdi>{fmtPlanMoney(value)}</bdi> : <Unavailable />)
export const DateOrUnavailable = ({ iso }) => (iso ? <>{fmtDate(iso)}</> : <Unavailable />)

/**
 * Platform rental invoices (plan fee + extra-student charge), shared by «اشتراكي» and the Super Admin billing tab.
 * Every figure is the server's; a missing one reads "غير متاح". `showOwner` adds the customer column for admins.
 * Selecting an invoice number opens its details via `onOpen`. Styled like DataTable but kept as a plain table: callers
 * already frame it in their own card and empty states, and DataTable would add a second card and its own empty state.
 */
export default function PlatformInvoicesTable({ invoices, showOwner = false, onOpen, plans = [] }) {
  const headers = ['رقم الفاتورة', ...(showOwner ? ['العميل'] : []), 'حالة الدفع', 'الفترة', 'الخطة', 'رسوم الخطة', 'الطلاب الإضافيون', 'الإجمالي', 'المرجع', 'التاريخ']
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-sm">
        <caption className="sr-only">فواتير اشتراك المنصة</caption>
        <thead>
          <tr>
            {headers.map((h) => <th key={h} scope="col" className="whitespace-nowrap border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-start text-xs font-semibold text-ink-600">{h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">
          {invoices.map((inv) => {
            const plan = findPlan(plans, inv.planKey)
            const kind = invoiceKind(inv.kind)
            return (
              <tr key={inv.id} className="text-ink-700 transition-colors hover:bg-brand-50/40">
                <td className="px-4 py-3">
                  {onOpen
                    ? <button type="button" onClick={() => onOpen(inv)} className="inline-flex min-h-[36px] items-center whitespace-nowrap font-mono font-semibold text-brand-700 underline-offset-4 hover:underline" dir="ltr">{inv.number || `#${inv.id}`}</button>
                    : <span className="font-mono" dir="ltr">{inv.number || `#${inv.id}`}</span>}
                </td>
                {showOwner && <td className="px-4 py-3 font-semibold text-ink-900">{inv.owner?.name || <Unavailable />}</td>}
                <td className="whitespace-nowrap px-4 py-3"><InvoiceStateBadge state={inv.paymentState} /></td>
                <td className="px-4 py-3">{inv.periodStart && inv.periodEnd ? <>{fmtDate(inv.periodStart)} - {fmtDate(inv.periodEnd)}</> : <Unavailable />}</td>
                <td className="px-4 py-3">
                  {plan ? <span dir="ltr">{plan.name}</span> : <Unavailable />}
                  {kind && <span className="block text-xs text-ink-500">{kind.label}</span>}
                </td>
                <td className="px-4 py-3"><Money value={inv.baseAmount} /></td>
                <td className="px-4 py-3">
                  <Money value={inv.extraStudentsCharge} />
                  {typeof inv.extraStudents === 'number' && inv.extraStudents > 0 && <span className="block text-xs text-ink-500">{inv.extraStudents} طالب إضافي</span>}
                </td>
                <td className="px-4 py-3 whitespace-nowrap font-bold text-ink-900"><Money value={inv.total} /></td>
                <td className="px-4 py-3 font-mono text-xs" dir="ltr">{inv.reference || <Unavailable />}</td>
                <td className="px-4 py-3"><DateOrUnavailable iso={inv.submittedAt} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
