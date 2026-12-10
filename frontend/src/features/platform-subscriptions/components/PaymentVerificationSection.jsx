import { useState } from 'react'
import { Eye, Receipt } from 'lucide-react'
import { planPriceLabel } from '../plans'
import { BACKEND_PENDING_NOTE, PAYMENT_STATES } from '../applications'
import { Field, PaymentEvidenceBadge, SectionCard } from './ApplicationPrimitives'
import PaymentReviewDialog, { ReceiptPreviewPlaceholder } from './PaymentReviewDialog'

const NOTES = {
  UNAVAILABLE: 'مفيش بيانات دفع أو إيصال لهذا الطلب من الخادم بعد؛ التحقق من الدفع هيتم من هنا بعد ربط الواجهة الخلفية.',
  PENDING: 'الإيصال المرفوع مش دليل كافي: لازم تتأكد من وصول المبلغ فعلياً في حساب InstaPay الخاص بدروس.',
  VERIFIED: 'تم تأكيد وصول المبلغ. تأكيد الدفع لا ينشئ الحساب؛ الاعتماد خطوة منفصلة.',
  REJECTED: 'تم رفض الإيصال. لو وصل مبلغ فعلاً فلازم يترد يدوياً.',
}

/**
 * Step 1 of the review: payment evidence, kept apart from approval. Renders whichever state it is given; today
 * every application is UNAVAILABLE because the backend holds no payment data. The receipt is only ever a placeholder
 * here: a real receipt must come through a protected, short-lived link, never inline. "مراجعة الدفع" opens the
 * read-only review dialog; every verification action inside it is disabled.
 */
export default function PaymentVerificationSection({ application, payment = null }) {
  const [reviewing, setReviewing] = useState(false)
  const state = application.paymentState || PAYMENT_STATES.UNAVAILABLE
  const plan = application.plan
  const required = plan && !plan.custom ? planPriceLabel(plan) : null
  return (
    <SectionCard step={1} icon={Receipt} title="التحقق من الدفع" aside={<PaymentEvidenceBadge state={state} />}>
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
        <div className="grid grid-cols-2 gap-4">
          <Field label="المبلغ المطلوب (حسب الخطة)" value={required} note={plan?.custom ? 'سعر مخصّص' : undefined} />
          <Field label="المبلغ المعلن" value={payment?.claimedAmount} note={BACKEND_PENDING_NOTE} />
          <Field label="رقم العملية" value={payment?.reference} ltr note={BACKEND_PENDING_NOTE} />
          <Field label="تاريخ الرفع" value={payment?.submittedAt} note={BACKEND_PENDING_NOTE} />
          <div className="col-span-2">
            <Field label="ملاحظات التحقق" value={payment?.verificationNotes} note={BACKEND_PENDING_NOTE} />
          </div>
        </div>
        <ReceiptPreviewPlaceholder />
      </div>
      <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-900">{NOTES[state.key]}</p>
      <div className="mt-3 flex items-center justify-end gap-3">
        <span className="text-xs text-ink-500">التأكيد والرفض {BACKEND_PENDING_NOTE}</span>
        <button type="button" onClick={() => setReviewing(true)} className="btn-primary">
          <Eye size={16} aria-hidden="true" /> مراجعة الدفع
        </button>
      </div>
      <PaymentReviewDialog open={reviewing} onClose={() => setReviewing(false)} application={application} payment={payment} />
    </SectionCard>
  )
}
