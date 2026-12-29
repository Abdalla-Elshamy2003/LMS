import { Link } from 'react-router-dom'
import { Check, Clock, Hourglass, MessageCircle } from 'lucide-react'
import { BONUS_DAYS } from '../plans'
import { UNAVAILABLE } from '../applications'

/**
 * Design 06: the card that replaces the Contact form once a plan request is sent. Waiting in the theme inks (brand for the open step,
 * mint for the done one), never a success or paid state. The request went through the existing Contact endpoint, which returns no tracking number,
 * so the reference reads "غير متاح" and only the first step is done. Nothing is activated before payment review.
 */
export default function SubscriptionPendingNotice({ plan, email, whatsappHref }) {
  if (!plan) return null
  const steps = [
    { label: 'استلام الطلب', note: 'تم الآن', state: 'done' },
    plan.custom
      ? { label: 'الاتفاق على الحدود والسعر', note: 'الخطوة الجاية — فريق دروس هيتواصل معاك', state: 'current' }
      : { label: 'مراجعة الدفع بواسطة فريق دروس', note: 'الخطوة الجاية — هنبعتلك تفاصيل الدفع ونراجع التحويل بنفسنا', state: 'current' },
    { label: 'الموافقة وإنشاء الحساب', note: 'لسه — بعد تأكيد الدفع فقط' },
    plan.custom
      ? { label: 'بدء فترة الاشتراك', note: 'حسب الاتفاق' }
      : { label: `فترة اشتراكك: شهر + ${BONUS_DAYS} يوم هدية`, note: 'تبدأ من تاريخ التفعيل' },
  ]
  return (
    <div role="status" className="flex flex-col items-center py-6 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-600 ring-8 ring-brand-50/50">
        <Hourglass size={30} aria-hidden="true" />
      </span>
      <h2 className="mt-4 font-display text-2xl font-extrabold text-ink-900">
        {plan.custom ? 'تم استلام طلبك — بانتظار التواصل' : 'تم استلام طلبك — بانتظار مراجعة الدفع'}
      </h2>
      <p className="mt-2 max-w-md leading-7 text-ink-600">
        طلبك لخطة <span dir="ltr" className="font-bold text-ink-900">{plan.name}</span> وصل.
        {' '}{plan.custom ? 'فريق دروس هيتفق معاك على الحدود والسعر قبل أي تفعيل.' : 'فريق دروس هيتأكد من التحويل فعلياً قبل أي موافقة.'}
        {email && <> هنتواصل معاك على <bdi dir="ltr" className="font-bold text-ink-900">{email}</bdi>.</>}
      </p>
      <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-ink-100 px-4 py-1.5 text-sm">
        <span className="text-ink-500">رقم الطلب</span>
        <span className="font-semibold text-ink-500" title="رقم المتابعة يظهر بعد تجهيز نظام طلبات الاشتراك">{UNAVAILABLE}</span>
      </p>

      <ol className="mt-6 w-full max-w-sm text-start">
        {steps.map((s, i) => (
          <li key={s.label} className="relative flex gap-3 pb-6 last:pb-0">
            {i < steps.length - 1 && <span aria-hidden="true" className="absolute start-4 top-9 h-[calc(100%-2.5rem)] w-px bg-brand-100" />}
            <span className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full font-display text-sm font-bold ${
              s.state === 'done' ? 'bg-mint-500 text-white' : s.state === 'current' ? 'bg-brand-600 text-white ring-4 ring-brand-100' : 'border-2 border-ink-200 bg-white text-ink-500'}`}>
              {s.state === 'done' ? <Check size={16} aria-hidden="true" /> : s.state === 'current' ? <Clock size={16} aria-hidden="true" /> : i + 1}
            </span>
            <div aria-current={s.state === 'current' ? 'step' : undefined}>
              <p className={`text-sm font-bold ${s.state ? 'text-ink-900' : 'text-ink-500'}`}>{s.label}</p>
              <p className="text-xs text-ink-500">{s.note}</p>
            </div>
          </li>
        ))}
      </ol>

      <p className="mt-6 max-w-md rounded-xl bg-brand-50 px-4 py-2 text-xs leading-5 text-ink-600">
        الطلب اتبعت كطلب تواصل، ومفيش إيصال اتبعت من النموذج. <b>مفيش حساب بيتفعّل قبل المراجعة.</b>
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn-soft">العودة للرئيسية</Link>
        {whatsappHref && (
          <a href={whatsappHref} target="_blank" rel="noreferrer" className="btn-soft text-brand-700">
            <MessageCircle size={16} aria-hidden="true" /> تواصل واتساب
          </a>
        )}
      </div>
    </div>
  )
}
