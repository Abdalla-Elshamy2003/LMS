import { Link } from 'react-router-dom'
import { CheckCircle2, Hourglass, MessageCircle } from 'lucide-react'
import { BONUS_RULE } from '../plans'
import { BACKEND_PENDING_NOTE } from '../applications'

/**
 * Shown under the Contact success message when a plan was chosen (design 06). The request went through the existing
 * Contact endpoint, so it is a contact lead: only that step is marked done. There is no tracking number, payment
 * state or approval to show, and none is invented.
 */
export default function SubscriptionPendingNotice({ plan, whatsappHref }) {
  if (!plan) return null
  const steps = [
    { label: 'إرسال طلب التواصل', note: 'تم الآن', done: true },
    { label: plan.custom ? 'الاتفاق على الحدود والسعر' : 'مراجعة الدفع بواسطة فريق دروس', note: BACKEND_PENDING_NOTE },
    { label: 'الموافقة وإنشاء الحساب', note: 'بعد تأكيد الدفع فقط' },
    { label: 'بدء فترة الاشتراك', note: plan.custom ? 'حسب الاتفاق' : BONUS_RULE },
  ]
  return (
    <div className="mt-6 w-full max-w-md text-start">
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <p className="flex items-center gap-2 font-display font-bold text-amber-900">
          <Hourglass size={18} className="text-amber-600" aria-hidden="true" /> طلب الاشتراك بانتظار المراجعة الإدارية
        </p>
        <p className="mt-2 text-sm leading-6 text-amber-900">
          وصل طلبك كطلب تواصل لخطة <span dir="ltr" className="font-bold">{plan.name}</span>. فريق دروس هيراجعه ويتواصل معاك بنفسه.
          مفيش رقم متابعة ولا تأكيد دفع ولا موافقة لحد ما يتجهّز نظام طلبات الاشتراك، ولم يتم إرسال أي إيصال من هذا النموذج.
          <b> مفيش حساب بيتفعّل قبل المراجعة.</b>
        </p>
      </div>
      <ol className="mt-5 space-y-4">
        {steps.map((s, i) => (
          <li key={s.label} className="flex items-start gap-3">
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-sm font-bold ${s.done ? 'bg-emerald-600 text-white' : 'border-2 border-ink-200 bg-white text-ink-500'}`}>
              {s.done ? <CheckCircle2 size={16} aria-hidden="true" /> : i + 1}
            </span>
            <div>
              <p className={`text-sm font-bold ${s.done ? 'text-ink-900' : 'text-ink-600'}`}>{s.label}</p>
              <p className="text-xs text-ink-500">{s.note}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn-soft">العودة للرئيسية</Link>
        {whatsappHref && <a href={whatsappHref} target="_blank" rel="noreferrer" className="btn-soft text-brand-700"><MessageCircle size={16} aria-hidden="true" /> تواصل واتساب</a>}
      </div>
    </div>
  )
}
