import { useState } from 'react'
import { CheckCircle2, Receipt } from 'lucide-react'
import api from '../../../lib/api'
import { useAction } from '../../../hooks/useResource'
import { ErrorState, SkeletonList, Tag } from '../../../components/ui'
import { fmtDate, fmtDateTime } from '../../../lib/format'
import { paymentMethod } from '../billing'
import { fmtPlanMoney } from '../plans'
import { adminReadError, canConfirmPayment, financialStatus, invoiceStatus } from '../applications'
import { Field, SectionCard } from './ApplicationPrimitives'
import ConfirmTransferDialog from './ConfirmTransferDialog'

/**
 * Step 1 of the review: the application's own invoice, with the amount fixed when it was submitted (never today's
 * catalogue price), and the transfer once an administrator has found it on the statement. Confirming opens no account.
 */
export default function PaymentVerificationSection({ application, invoice, onChanged }) {
  const [confirming, setConfirming] = useState(false)
  const confirm = useAction((body) => api.post(`/platform/admin/applications/${application.id}/confirm-payment`, body), {
    onSuccess: () => { setConfirming(false); onChanged('الدفع اتأكد. فاضل تقبل الطلب وتفتح الحساب.') },
  })
  const { data, loading, error, status, reload } = invoice
  const financial = data && financialStatus(data.financialConfirmationStatus)
  const stored = data && invoiceStatus(data.invoiceStatus)
  const paid = application.review
  const open = () => { confirm.clearError(); setConfirming(true) }
  return (
    <SectionCard step={1} icon={Receipt} title="الفاتورة والدفع" aside={financial && <Tag tone={financial.tone}>{financial.label}</Tag>}>
      {!data && loading && <SkeletonList rows={2} />}
      {!data && error && <ErrorState message={adminReadError(status)} onRetry={reload} />}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <Field label="رقم الفاتورة" value={data.invoiceId} />
            <Field label="المبلغ" value={fmtPlanMoney(data.amount, data.currency)} />
            <Field label="تاريخ الإصدار" value={fmtDateTime(data.issuedAt)} />
            <Field label="تاريخ الانتهاء" value={fmtDateTime(data.expiresAt)} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Tag tone={stored.tone}>{stored.label}</Tag>
            {data.expired && data.invoiceStatus === 'UNPAID' && <Tag tone="warning">الفاتورة منتهية الصلاحية</Tag>}
          </div>
          {paid?.paymentConfirmedAt && (
            <div className="mt-4 grid gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:grid-cols-4">
              <Field label="المبلغ المستلم" value={fmtPlanMoney(paid.receivedAmount)} />
              <Field label="رقم العملية" value={<bdi dir="ltr" className="break-all">{paid.paymentReference}</bdi>} />
              <Field label="وصل يوم" value={fmtDate(paid.receivedOn)} />
              <Field label="الطريقة" value={paymentMethod(paid.paymentMethod)?.label} />
              <div className="sm:col-span-4"><Field label="أكّد الدفع" value={`${paid.paymentConfirmedBy || 'الإدارة'} · ${fmtDateTime(paid.paymentConfirmedAt)}`} /></div>
              {paid.paymentNotes && <div className="sm:col-span-4"><Field label="ملاحظات" value={paid.paymentNotes} /></div>}
            </div>
          )}
          {canConfirmPayment(application.applicationStatus) && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-600">دوّر على التحويل في كشف الحساب الأول. التأكيد لوحده مش بيفتح حساب.</p>
              <button type="button" onClick={open} className="btn-primary"><CheckCircle2 size={16} aria-hidden="true" /> سجّل وصول الدفع</button>
            </div>
          )}
          {confirming && (
            <ConfirmTransferDialog title={`دفع ${application.applicantName}`} required={data.amount} pending={confirm.pending} error={confirm.error}
              effect="بعد التأكيد تقدر تقبل الطلب وتفتح الحساب. المدة بتبدأ من يوم التأكيد، ومعاها الأيام الهدية."
              onConfirm={confirm.run} onClose={() => setConfirming(false)} />
          )}
        </>
      )}
    </SectionCard>
  )
}
