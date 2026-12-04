import { Link } from 'react-router-dom'
import PaymentIcon from '../../components/payments/PaymentIcon'
import { Tag } from '../../components/ui'
import DataTable from '../_shared/DataTable'
import { invoiceState, money } from '../payments/invoices'
import { fmtDay } from '../../lib/subscriptions'

const COLUMNS = [
  {
    key: 'description', header: 'الفاتورة', primary: true,
    cell: (inv) => (
      <Link to={`/app/my-payments/${inv.id}`} className="flex min-h-[44px] items-center gap-3 font-bold text-ink-900 hover:text-brand-700">
        <PaymentIcon code={inv.method} size={36} className="shrink-0" />
        <span className="min-w-0">
          <span className="block truncate">{inv.description}</span>
          <bdi dir="ltr" className="block text-start font-mono text-xs font-semibold text-ink-500">{inv.number}</bdi>
        </span>
      </Link>
    ),
  },
  { key: 'status', header: 'الحالة', cell: (inv) => <Tag tone={invoiceState(inv.status).tag}>{invoiceState(inv.status).label}</Tag> },
  { key: 'createdAt', header: 'التاريخ', cell: (inv) => fmtDay(inv.createdAt) },
  { key: 'methodName', header: 'طريقة الدفع', hideOnMobile: true },
  {
    key: 'total', header: 'الإجمالي', align: 'end',
    cell: (inv) => (
      <span className="block">
        <b className="font-display text-base text-ink-900">{money(inv.total)}</b>
        {inv.status === 'UNPAID' && inv.fawryCode && <span className="block text-[11px] font-bold text-brand-700">كود فوري جاهز</span>}
      </span>
    ),
  },
]

/** A student's invoices: number, state, what each pays for and the total. Each opens its invoice page. */
export default function InvoiceTable({ caption, invoices, empty }) {
  return <DataTable caption={caption} columns={COLUMNS} rows={invoices} topic="payments" empty={empty} pageSize={20} maxHeight={null} />
}
