import { AlertTriangle, FileSearch, FileText } from 'lucide-react'
import { Modal, Tag } from '../../../components/ui'
import { findPlan, fmtPlanMoney } from '../plans'
import { invoiceKind, paymentMethod } from '../billing'
import { Field } from './ApplicationPrimitives'
import InvoiceStateBadge from './InvoiceStateBadge'
import { DateOrUnavailable, Money } from './PlatformInvoicesTable'

const amount = (n) => (typeof n === 'number' && Number.isFinite(n) ? fmtPlanMoney(n) : null)

/**
 * One platform invoice in full, read-only: what the rental was for, the plan fee, the extra-student line (count ×
 * the server's per-student price when it sends one), the total, and the payment's reference, dates and state.
 * The receipt is never shown here; it is only ever served through a protected, short-lived link.
 */
export default function PlatformInvoiceDetails({ invoice, onClose, showOwner = false, plans = [] }) {
  const plan = findPlan(plans, invoice?.planKey)
  const kind = invoiceKind(invoice?.kind)
  const method = paymentMethod(invoice?.paymentMethod)
  const perStudent = invoice && typeof invoice.extraStudents === 'number' && typeof invoice.extraStudentPrice === 'number'
    ? `${invoice.extraStudents} × ${fmtPlanMoney(invoice.extraStudentPrice)}` : null
  return (
    <Modal open={!!invoice} onClose={onClose} wide icon={FileText} footer={<button type="button" onClick={onClose} className="btn-ghost ms-auto">إغلاق</button>} title={<>تفاصيل الفاتورة {invoice && <span dir="ltr" className="font-mono">{invoice.number || `#${invoice.id}`}</span>}</>}>
      {invoice && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <InvoiceStateBadge state={invoice.paymentState} />
            {kind && <Tag>{kind.label}</Tag>}
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {showOwner && <Field label="العميل" value={invoice.owner?.name} />}
            <Field label="الخطة" value={plan ? <span dir="ltr">{plan.name}</span> : null} />
            <div><p className="text-xs text-ink-500">الفترة</p><p className="mt-0.5 text-sm font-bold text-ink-900"><DateOrUnavailable iso={invoice.periodStart} /> - <DateOrUnavailable iso={invoice.periodEnd} /></p></div>
          </div>

          <dl className="divide-y divide-ink-200 rounded-xl border border-ink-200 text-sm">
            <div className="flex items-center justify-between gap-3 p-3"><dt className="text-ink-600">رسوم الخطة</dt><dd className="font-bold"><Money value={invoice.baseAmount} /></dd></div>
            <div className="flex items-center justify-between gap-3 p-3">
              <dt className="text-ink-600">الطلاب الإضافيون {perStudent && <span className="text-xs text-ink-500">({perStudent})</span>}</dt>
              <dd className="font-bold"><Money value={invoice.extraStudentsCharge} /></dd>
            </div>
            <div className="flex items-center justify-between gap-3 bg-ink-50 p-3"><dt className="font-bold text-ink-900">الإجمالي</dt><dd className="font-display text-base font-bold text-ink-900"><Money value={invoice.total} /></dd></div>
          </dl>
          <p className="text-xs text-ink-500">المبالغ كما أصدرها الخادم في الفاتورة؛ إيجار المنصة فقط، ولا تشمل حصة المبيعات أو التسويات.</p>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Field label="طريقة الدفع" value={method?.label} />
            <Field label="مرجع التحويل" value={invoice.reference} ltr />
            <Field label="المبلغ المعلن" value={amount(invoice.claimedAmount)} ltr />
            <div><p className="text-xs text-ink-500">تاريخ الإرسال</p><p className="mt-0.5 text-sm font-bold text-ink-900"><DateOrUnavailable iso={invoice.submittedAt} /></p></div>
            <div><p className="text-xs text-ink-500">تاريخ التأكيد</p><p className="mt-0.5 text-sm font-bold text-ink-900"><DateOrUnavailable iso={invoice.verifiedAt} /></p></div>
          </div>
          {invoice.paymentState === 'REJECTED' && (
            <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> سبب الرفض: {invoice.rejectionReason || 'غير متاح'}
            </p>
          )}
          <p className="flex items-center gap-2 rounded-xl border border-dashed border-ink-300 bg-white px-3 py-2 text-xs text-ink-600">
            <FileSearch size={14} aria-hidden="true" /> الإيصال لا يُعرض هنا؛ يظهر فقط عبر رابط محمي من الخادم للمصرّح لهم.
          </p>
        </div>
      )}
    </Modal>
  )
}
