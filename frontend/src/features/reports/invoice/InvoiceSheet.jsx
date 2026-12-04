import { Clock, RefreshCw, XCircle } from 'lucide-react'
import { Spinner } from '../../../components/ui'
import PaymentIcon from '../../../components/payments/PaymentIcon'
import { monthsLabel } from '../../../lib/subscriptions'
import { fmtWhen, money } from '../../payments/invoices'
import { Closed, Paid } from './InvoiceNotices'
import FawryBox from './FawryBox'
import WalletBox from './WalletBox'

const RECEIPT_SENT = 'وصلنا الإيصال. الإدارة هتراجعه وأول ما يتأكد اشتراكك هيبدأ ويوصلك إشعار.'

/**
 * The invoice as a document: who it's for, what it's for, the fee and the total, and how to pay it.
 * This is the element print.css puts on paper (`.invoice-sheet`).
 */
export default function InvoiceSheet({ inv, state, label, open, now, busy, onCheck, onRenew, onReceiptSent }) {
  return (
    <article className="invoice-sheet overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-ink-200">
      {/* Header */}
      <div className="bg-brand-950 p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div>
            <p className="font-brand text-3xl font-bold tracking-tight">دروس</p>
            <p className="mt-0.5 text-[11px] text-brand-100" dir="ltr">droos.com.co</p>
            <p className="mt-5 text-xs font-bold text-brand-100">فاتورة رقم</p>
            <p dir="ltr" className="text-end font-mono text-xl font-black tracking-wider">{inv.number}</p>
          </div>
          <div className="text-end">
            <span className={`inline-block rounded-full bg-white px-3 py-1 text-xs font-extrabold ring-1 ${state.tone}`}>{state.label}</span>
            <p className="mt-5 text-xs font-bold text-brand-100">الإجمالي</p>
            <p className="font-display text-3xl font-black sm:text-4xl">{money(inv.total)}</p>
          </div>
        </div>
      </div>

      {/* Parties */}
      <div className="grid gap-6 border-b border-ink-100 p-6 sm:grid-cols-2 sm:p-8">
        <div>
          <p className="text-[11px] font-extrabold text-ink-500">فاتورة لـ</p>
          <p className="mt-2 text-base font-extrabold text-ink-900">{inv.studentName}</p>
          {inv.studentCode && <p className="mt-0.5 text-xs text-ink-600">كود الطالب: <bdi dir="ltr" className="font-mono">{inv.studentCode}</bdi></p>}
          {inv.phone && <p className="mt-0.5 text-xs text-ink-600"><bdi dir="ltr">{inv.phone}</bdi></p>}
          {inv.email && <p className="mt-0.5 break-all text-xs text-ink-600"><bdi dir="ltr">{inv.email}</bdi></p>}
        </div>
        <dl className="grid grid-cols-[auto,1fr] content-start gap-x-4 gap-y-1.5 text-xs">
          <dt className="text-ink-500">تاريخ الإصدار</dt><dd className="font-bold text-ink-800">{fmtWhen(inv.createdAt)}</dd>
          <dt className="text-ink-500">المدرس</dt><dd className="font-bold text-ink-800">{inv.teacher}</dd>
          <dt className="text-ink-500">طريقة الدفع</dt><dd className="flex items-center gap-1.5 font-bold text-ink-800"><PaymentIcon code={inv.method} size={18} /> {label}</dd>
          {inv.gateway && inv.expiresAt && inv.status !== 'PAID' && <><dt className="text-ink-500">الكود صالح لحد</dt><dd className="font-bold text-ink-800">{fmtWhen(inv.expiresAt)}</dd></>}
          {inv.paidAt && <><dt className="text-ink-500">اتدفعت يوم</dt><dd className="font-bold text-emerald-700">{fmtWhen(inv.paidAt)}</dd></>}
        </dl>
      </div>

      {/* How to pay, or that it's paid */}
      <div className="border-b border-ink-100 p-6 sm:p-8">
        {inv.status === 'PAID' && <Paid inv={inv} />}
        {inv.status === 'CANCELLED' && <Closed icon={XCircle} title="الفاتورة دي اتلغت" hint="لو لسه عايز تشترك اعمل فاتورة جديدة من «مدفوعاتي»." />}
        {inv.gateway && inv.status === 'EXPIRED' && (
          <Closed icon={Clock} title="كود فوري ده انتهى" hint="اطلع كود جديد بنفس المبلغ وادفع بيه قبل ما يخلص.">
            <button type="button" disabled={!!busy} onClick={onRenew} className="btn-primary mt-4 print:hidden">
              {busy === 'renew' ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <><RefreshCw size={16} aria-hidden="true" />اطلع كود جديد</>}
            </button>
          </Closed>
        )}
        {inv.gateway && inv.status === 'UNPAID' && inv.fawryCode && <FawryBox inv={inv} now={now} busy={busy} onCheck={onCheck} />}
        {!inv.gateway && open && <WalletBox inv={inv} label={label} onSent={(d) => onReceiptSent(d, RECEIPT_SENT)} />}
      </div>

      {/* Items */}
      <div className="p-6 sm:p-8">
        <h3 className="text-sm font-extrabold text-ink-800">تفاصيل الفاتورة</h3>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="border-b border-ink-100 text-xs text-ink-500">
              <th scope="col" className="py-2 text-start font-bold">البند</th>
              <th scope="col" className="py-2 text-end font-bold">المبلغ</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-ink-50">
              <td className="py-3 pe-4">
                <p className="font-bold leading-6 text-ink-800">{inv.description}</p>
                <p className="text-xs text-ink-600">المدة: {monthsLabel(inv.months)} · كل كورسات السنة والمادة</p>
              </td>
              <td className="whitespace-nowrap py-3 text-end align-top font-bold text-ink-800">{money(inv.baseAmount)}</td>
            </tr>
            {Number(inv.feeAmount) > 0 && (
              <tr className="border-b border-ink-50">
                <td className="py-3 pe-4 text-ink-700">رسوم تحويل {label} ({Number(inv.feePercent).toLocaleString('ar-EG')}٪)</td>
                <td className="whitespace-nowrap py-3 text-end font-bold text-ink-800">{money(inv.feeAmount)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td className="pt-4 text-base font-extrabold text-ink-900">الإجمالي</td>
              <td className="whitespace-nowrap pt-4 text-end text-xl font-black text-brand-800">{money(inv.total)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="mt-6 border-t border-dashed border-ink-200 pt-4 text-[11px] leading-6 text-ink-500">
          الاشتراك بيفتح كل كورسات السنة والمادة عند المدرس، واللي بينزل منها خلال المدة. سياسة الاسترداد على droos.com.co/refund.
        </p>
      </div>
    </article>
  )
}
