import { ShieldCheck, Smartphone } from 'lucide-react'
import { fmtPlanMoney } from '../plans'
import ReceiptUploadField from './ReceiptUploadField'

/**
 * The InstaPay block of the Contact form (design 05), for priced plans only: the amount payable, the receipt field
 * (disabled until the secured endpoint exists) and the verification notice. It shows no InstaPay account and no
 * transfer instructions, and adds nothing to the Contact request.
 */
export default function ContactPaymentSection({ plan }) {
  if (!plan || plan.custom) return null
  return (
    <section aria-labelledby="contact-payment-title" className="space-y-4 rounded-2xl border border-grape-200 bg-grape-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 id="contact-payment-title" className="flex items-center gap-2 font-display font-bold text-ink-900">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-grape-500 text-white"><Smartphone size={18} aria-hidden="true" /></span>
          الدفع عبر <span dir="ltr">InstaPay</span>
        </h4>
        <span className="chip border border-grape-200 bg-white text-grape-800">المطلوب: {fmtPlanMoney(plan.monthlyPrice)}</span>
      </div>
      <ReceiptUploadField id="contact-receipt" />
      <p className="flex items-start gap-2 rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs leading-5 text-ink-600">
        <ShieldCheck size={14} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <span>
          الإيصال وحده مش تأكيد للدفع: فريق دروس بيتحقق بنفسه من وصول المبلغ قبل تفعيل أي حساب.
          {' '}<b>هذا النموذج يرسل طلب تواصل فقط، ولا يرسل إيصالاً أو دفعاً.</b>
        </span>
      </p>
    </section>
  )
}
