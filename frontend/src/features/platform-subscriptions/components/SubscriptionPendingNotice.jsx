import { Link } from 'react-router-dom'
import { Hourglass, MessageCircle } from 'lucide-react'

/**
 * Replaces the Contact form once an inquiry about a plan is sent (a quote plan, or one not sold online). It went
 * through the contact endpoint, so there is no application number, no invoice and nothing to track. A real
 * application goes to /application-status instead.
 */
export default function SubscriptionPendingNotice({ plan, email, whatsappHref }) {
  return (
    <div role="status" className="flex flex-col items-center py-6 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-brand-600 ring-8 ring-brand-50/50">
        <Hourglass size={30} aria-hidden="true" />
      </span>
      <h2 className="mt-4 font-display text-2xl font-extrabold text-ink-900">
        {plan.custom ? 'استلمنا طلب عرض السعر' : 'استلمنا رسالتك'}
      </h2>
      <p className="mt-2 max-w-md leading-7 text-ink-600">
        رسالتك بخصوص خطة <bdi className="font-bold text-ink-900">{plan.name}</bdi> وصلت لفريق دروس.
        {email && <> هنتواصل معاك على <bdi dir="ltr" className="font-bold text-ink-900">{email}</bdi>.</>}
      </p>
      <p className="mt-6 max-w-md rounded-xl bg-brand-50 px-4 py-2 text-xs leading-5 text-ink-600">مفيش فاتورة اتعملت، ومفيش مبلغ مطلوب منك دلوقتي.</p>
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
