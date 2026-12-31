import { useState } from 'react'
import { Eye, Receipt } from 'lucide-react'
import { ErrorState, SkeletonList, Tag } from '../../../components/ui'
import { fmtDateTime } from '../../../lib/format'
import { fmtPlanMoney } from '../plans'
import { BACKEND_PENDING_NOTE, adminReadError, financialStatus, invoiceStatus } from '../applications'
import { Field, SectionCard } from './ApplicationPrimitives'
import PaymentReviewDialog, { ReceiptPreviewPlaceholder } from './PaymentReviewDialog'

/**
 * Step 1 of the review: the application's own invoice, with the amount fixed when it was submitted (never today's
 * catalogue price), and whether money for it was verified. Receipts and transfer numbers are not available yet, so
 * neither is drawn. The review dialog can be read; every action in it is disabled.
 */
export default function PaymentVerificationSection({ reference, invoice }) {
  const [reviewing, setReviewing] = useState(false)
  const { data, loading, error, status, reload } = invoice
  const money = data && fmtPlanMoney(data.amount, data.currency)
  const financial = data && financialStatus(data.financialConfirmationStatus)
  const stored = data && invoiceStatus(data.invoiceStatus)
  return (
    <SectionCard step={1} icon={Receipt} title="الفاتورة والتحقق من الدفع" aside={financial && <Tag tone={financial.tone}>التحقق المالي: {financial.label}</Tag>}>
      {!data && loading && <SkeletonList rows={2} />}
      {!data && error && <ErrorState message={adminReadError(status)} onRetry={reload} />}
      {data && (
        <>
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
            <div className="grid grid-cols-2 content-start gap-4">
              <Field label="رقم الفاتورة" value={data.invoiceId} />
              <Field label="المبلغ" value={money} />
              <Field label="تاريخ الإصدار" value={fmtDateTime(data.issuedAt)} />
              <Field label="تاريخ الانتهاء" value={fmtDateTime(data.expiresAt)} />
              <div className="col-span-2 flex flex-wrap gap-2">
                <Tag tone={stored.tone}>{stored.label}</Tag>
                {data.expired && <Tag tone="warning">الفاتورة منتهية الصلاحية</Tag>}
              </div>
            </div>
            <ReceiptPreviewPlaceholder />
          </div>
          {financial.note && <p className="mt-4 rounded-xl bg-ink-50 px-3 py-2 text-xs font-bold leading-5 text-ink-700">{financial.note}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
            <span className="text-xs text-ink-500">التأكيد والرفض {BACKEND_PENDING_NOTE}</span>
            <button type="button" onClick={() => setReviewing(true)} className="btn-soft"><Eye size={16} aria-hidden="true" /> مراجعة الدفع</button>
          </div>
          <PaymentReviewDialog open={reviewing} onClose={() => setReviewing(false)} reference={reference} required={money} />
        </>
      )}
    </SectionCard>
  )
}
