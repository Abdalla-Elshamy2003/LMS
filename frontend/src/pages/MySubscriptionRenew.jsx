import { Link } from 'react-router-dom'
import { ArrowRight, Lock } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EmptyState } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import { Notice } from '../features/_shared'
import { canViewSubscription } from '../features/platform-subscriptions/subscription'
import { usePlatformSubscription } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import RenewalRequest from '../features/platform-subscriptions/components/RenewalRequest'

/**
 * «تجديد الاشتراك» (design 15), opened from «اشتراكي». Same audience and data as that page: a TEACHER or CENTER_ADMIN,
 * reading the shared subscription context. The renewal endpoints do not exist yet, so this page sends nothing.
 */
export default function MySubscriptionRenew() {
  const { user } = useAuth()
  const { subscription, usage, invoices, notOwner } = usePlatformSubscription()
  const back = (
    <Link to="/app/my-subscription" className="btn-ghost">
      <ArrowRight size={16} aria-hidden="true" /> اشتراكي
    </Link>
  )
  if (!canViewSubscription(user?.role) || notOwner) {
    return (
      <div className="space-y-5">
        <PageHero title="تجديد الاشتراك" group="money" />
        <div className="card"><EmptyState icon={Lock} title="الصفحة غير متاحة لحسابك" hint="اشتراك المنصة خاص بأصحاب الأكاديميات والسناتر." /></div>
      </div>
    )
  }
  return (
    <div className="space-y-5">
      <PageHero title="تجديد الاشتراك" description="راجع فاتورة التجديد، حوّل عبر InstaPay، وارفع الإيصال لمراجعة فريق دروس." actions={back} />
      <Notice tone="info"><span className="font-normal">فاتورة التجديد غير متاحة بعد، وإرسال الإيصال مقفول. ما تحوّلش أي مبلغ من هنا دلوقتي.</span></Notice>
      <RenewalRequest subscription={subscription} usage={usage} invoices={invoices} />
    </div>
  )
}
