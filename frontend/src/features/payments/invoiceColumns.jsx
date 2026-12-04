import { Money, StatusTag } from '../_shared'

export const INVOICE_STATUS_FILTERS = [
  { value: '', label: 'الكل' },
  { value: 'PENDING', label: 'غير مدفوعة' },
  { value: 'PARTIAL', label: 'جزئية' },
  { value: 'PAID', label: 'مدفوعة' },
]

const amount = (key) => (i) => Number(i[key] || 0)

export const INVOICE_COLUMNS = [
  { key: 'studentName', header: 'الطالب', primary: true, sortable: true, cell: (i) => <span className="font-semibold text-ink-900">{i.studentName}</span> },
  { key: 'title', header: 'البيان' },
  { key: 'totalAmount', header: 'الإجمالي', align: 'end', sortable: true, sortValue: amount('totalAmount'), cell: (i) => <Money value={i.totalAmount} className="font-semibold text-ink-900" /> },
  { key: 'paidAmount', header: 'المدفوع', align: 'end', sortable: true, sortValue: amount('paidAmount'), cell: (i) => <Money value={i.paidAmount} /> },
  { key: 'remaining', header: 'المتبقي', align: 'end', sortable: true, sortValue: amount('remaining'), cell: (i) => <Money value={i.remaining} className={Number(i.remaining) > 0 ? 'font-semibold text-rose-700' : ''} /> },
  { key: 'status', header: 'الحالة', cell: (i) => <StatusTag kind="invoice" value={i.status} /> },
]

export const sumInvoices = (invoices) => invoices.reduce((total, i) => ({
  collected: total.collected + Number(i.paidAmount || 0),
  outstanding: total.outstanding + Number(i.remaining || 0),
}), { collected: 0, outstanding: 0 })
