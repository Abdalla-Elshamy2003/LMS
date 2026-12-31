import { ExternalLink } from 'lucide-react'
import { PLATFORM_INSTAPAY } from '../platformPayment'
import { SUBSCRIPTION_CAPABILITIES } from '../subscription'

/** The platform's InstaPay address as a copyable chip and its payment link, opened in a new tab. Hidden while the server
 *  cannot record a renewal or a plan change, so nobody sends money that nothing will match to their subscription. */
export default function InstapayAccount({ className = '' }) {
  if (!SUBSCRIPTION_CAPABILITIES.canRenew && !SUBSCRIPTION_CAPABILITIES.canRequestPlanChange) return <b className={className}>العنوان غير متاح حالياً، ما تحوّلش دلوقتي</b>
  return (
    <span className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
      <bdi dir="ltr" className="select-all rounded-md border border-grape-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-ink-900">{PLATFORM_INSTAPAY.handle}</bdi>
      <a href={PLATFORM_INSTAPAY.href} target="_blank" rel="noreferrer"
        className="inline-flex items-center gap-1 text-xs font-bold text-grape-700 underline underline-offset-4 hover:text-grape-800">
        افتح رابط الدفع <ExternalLink size={12} aria-hidden="true" />
      </a>
    </span>
  )
}
