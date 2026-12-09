import { CalendarCheck, CheckCircle2, FileSearch, Lock, XCircle } from 'lucide-react'
import { Modal } from '../../../components/ui'
import { BONUS_RULE, planPriceLabel } from '../plans'
import { BACKEND_PENDING_NOTE, PAYMENT_REVIEW_CAPABILITIES, UNAVAILABLE } from '../applications'
import { Field } from './ApplicationPrimitives'

/** Where a receipt will appear: only ever through a protected, short-lived link from the server, never inline. */
export function ReceiptPreviewPlaceholder() {
  return (
    <div className="flex min-h-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-ink-50 p-4 text-center" aria-label="معاينة الإيصال">
      <FileSearch size={24} className="text-ink-400" aria-hidden="true" />
      <p className="mt-2 text-sm font-bold text-ink-600">لا توجد معاينة إيصال</p>
      <p className="mt-1 text-xs text-ink-400">الإيصال هيظهر هنا عبر رابط محمي من الخادم؛ لا تُعرض أي بيانات خاصة هنا.</p>
    </div>
  )
}

/** A form input the backend cannot fill or receive yet: disabled, empty, and labelled as unavailable. */
function LockedInput({ id, label, type = 'text', ltr = false }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} type={type} className="input cursor-not-allowed bg-ink-50" dir={ltr ? 'ltr' : undefined} disabled placeholder={UNAVAILABLE} title={BACKEND_PENDING_NOTE} />
    </div>
  )
}

/**
 * The payment review dialog (design 09), opened from step 1 of the application details. It can be read, but nothing
 * in it acts: the received amount, reference, date, notes and the "I verified" acknowledgement are disabled, and
 * "confirm payment" / "reject receipt" stay off while PAYMENT_REVIEW_CAPABILITIES says so. No period dates are
 * computed, because there is no confirmed payment to start from.
 */
export default function PaymentReviewDialog({ open, onClose, application, payment = null }) {
  const plan = application.plan
  const required = plan && !plan.custom ? planPriceLabel(plan) : null
  const { canConfirm, canRejectReceipt, reason } = PAYMENT_REVIEW_CAPABILITIES
  return (
    <Modal open={open} onClose={onClose} size="lg" title={<>مراجعة الدفع — <span dir="ltr">{application.ref}</span></>}>
      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_240px]">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label={plan ? `المبلغ المطلوب (${plan.name})` : 'المبلغ المطلوب'} value={required} note={plan?.custom ? 'سعر مخصّص' : undefined} />
              <Field label="المبلغ المعلن من العميل" value={payment?.claimedAmount} note={BACKEND_PENDING_NOTE} />
            </div>
            <LockedInput id="payment-received-amount" label="المبلغ المستلم فعلياً (ج.م)" type="number" ltr />
            <div className="grid gap-4 sm:grid-cols-2">
              <LockedInput id="payment-reference" label="رقم العملية في كشف الحساب" ltr />
              <LockedInput id="payment-received-on" label="تاريخ الاستلام" ltr />
            </div>
          </div>
          <ReceiptPreviewPlaceholder />
        </div>

        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <h4 className="flex items-center gap-2 text-sm font-extrabold text-emerald-800">
            <CalendarCheck size={16} aria-hidden="true" /> ما سيحدث عند التأكيد (أول دفعة)
          </h4>
          <p className="mt-2 text-xs leading-6 text-emerald-900">
            {BONUS_RULE}، وتبدأ الفترة من تاريخ تأكيد الدفع. تواريخ الفترة المدفوعة والتجديد القادم: <b>{UNAVAILABLE}</b> — {BACKEND_PENDING_NOTE}.
          </p>
        </section>

        <div>
          <label className="label" htmlFor="payment-verification-notes">ملاحظات التحقق</label>
          <textarea id="payment-verification-notes" className="input cursor-not-allowed bg-ink-50" rows={2} disabled placeholder={UNAVAILABLE} title={BACKEND_PENDING_NOTE} />
        </div>

        <div>
          <label className="flex items-start gap-2 text-sm text-ink-500">
            <input type="checkbox" className="mt-1" disabled checked={false} readOnly />
            تأكدت بنفسي إن المبلغ وصل حساب <span dir="ltr">InstaPay</span> الخاص بدروس.
          </label>
          <p className="mt-1 text-xs text-ink-400">تأكيد الدفع لا ينشئ الحساب — الاعتماد خطوة منفصلة بعده.</p>
        </div>

        <p className="rounded-xl bg-ink-50 px-3 py-2 text-xs font-bold text-ink-500"><Lock size={12} className="ml-1 inline" aria-hidden="true" /> {reason}</p>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" disabled={!canRejectReceipt} aria-disabled={!canRejectReceipt} title={BACKEND_PENDING_NOTE}
            className="btn-soft text-rose-700 disabled:cursor-not-allowed disabled:opacity-50">
            <XCircle size={16} aria-hidden="true" /> رفض الإيصال
          </button>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onClose} className="btn-ghost">إغلاق</button>
            <button type="button" disabled={!canConfirm} aria-disabled={!canConfirm} title={BACKEND_PENDING_NOTE}
              className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
              <CheckCircle2 size={16} aria-hidden="true" /> تأكيد استلام الدفع
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
