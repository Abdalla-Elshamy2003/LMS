import { ShieldCheck, Smartphone } from 'lucide-react'
import { fmtPlanMoney } from '../plans'
import { RECEIPT_RULES_LABEL, RECEIPT_UPLOAD } from '../receipt'
import { BACKEND_PENDING_NOTE } from '../applications'
import { LockedInput } from './ApplicationPrimitives'
import ReceiptUploadField from './ReceiptUploadField'
import InstapayAccount from './InstapayAccount'

/** One numbered InstaPay step, in the grape ink the payment block uses throughout. */
function Step({ n, children }) {
  return (
    <li className="flex items-start gap-3 text-sm leading-6 text-ink-700">
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-grape-500 font-display text-xs font-bold text-white">{n}</span>
      <span>{children}</span>
    </li>
  )
}

/**
 * The InstaPay block of the Contact form (design 05), for priced plans only: the amount payable, the three transfer
 * steps, the reference / amount / receipt fields and the acknowledgement. The Droos InstaPay address and link come from
 * platformPayment.js; every field stays disabled and nothing here is added to the Contact request until the secured receipt endpoint exists.
 */
export default function ContactPaymentSection({ plan }) {
  if (!plan || plan.custom) return null
  const locked = !RECEIPT_UPLOAD.enabled
  return (
    <section aria-labelledby="contact-payment-title" className="space-y-4 rounded-2xl border border-grape-200 bg-grape-50 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 id="contact-payment-title" className="flex items-center gap-2 font-display font-bold text-ink-900">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-grape-500 text-white"><Smartphone size={18} aria-hidden="true" /></span>
          الدفع عبر <span dir="ltr">InstaPay</span>
        </h4>
        <span className="chip border border-grape-200 bg-white text-grape-800">المطلوب: {fmtPlanMoney(plan.monthlyPrice)}</span>
      </div>

      <ol className="space-y-2.5">
        <Step n={1}>
          حوّل <b dir="ltr">{fmtPlanMoney(plan.monthlyPrice)}</b> على عنوان InstaPay الخاص بدروس:{' '}
          <InstapayAccount />
        </Step>
        <Step n={2}>اكتب رقم العملية والمبلغ اللي حوّلته.</Step>
        <Step n={3}>ارفع صورة الإيصال ({RECEIPT_RULES_LABEL}).</Step>
      </ol>

      <div className="grid gap-4 sm:grid-cols-2">
        <LockedInput id="contact-payment-reference" label="رقم العملية / المرجع" />
        <LockedInput id="contact-payment-amount" label="المبلغ المحوّل (ج.م)" />
      </div>
      <ReceiptUploadField id="contact-receipt" />

      <label className={`flex items-start gap-2 text-xs leading-5 ${locked ? 'cursor-not-allowed text-ink-500' : 'text-ink-700'}`} title={locked ? BACKEND_PENDING_NOTE : undefined}>
        <input type="checkbox" disabled={locked} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600" />
        أقر إن بيانات التحويل صحيحة وإن الطلب مش بيتفعّل قبل مراجعة الدفع.
      </label>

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
