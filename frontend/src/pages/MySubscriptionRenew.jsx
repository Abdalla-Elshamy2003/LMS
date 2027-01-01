import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Lock, MessageCircle, ReceiptText } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EmptyState, ErrorState, PageLoader } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import { Notice } from '../features/_shared'
import { WHATSAPP_HREF } from '../features/marketing/contactChannels'
import { canViewSubscription, isLegacy, upcomingInvoice } from '../features/platform-subscriptions/subscription'
import { usePlatformSubscription, useSubscriptionDetails } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import RenewalRequest from '../features/platform-subscriptions/components/RenewalRequest'

/**
 * «تجديد الاشتراك» (design 15), opened from «اشتراكي». Same audience and data as that page: a TEACHER or CENTER_ADMIN,
 * reading the shared subscription context.
 */
export default function MySubscriptionRenew() {
  const { user } = useAuth()
  const { subscription, plans, loading, loaded, error, reload, notOwner } = usePlatformSubscription()
  const allowed = canViewSubscription(user?.role) && !notOwner
  const { invoices } = useSubscriptionDetails(allowed && loaded)
  const [sent, setSent] = useState(false)
  const back = <Link to="/app/my-subscription" className="btn-ghost"><ArrowRight size={16} aria-hidden="true" /> اشتراكي</Link>
  if (!allowed) {
    return (
      <div className="space-y-5">
        <PageHero title="تجديد الاشتراك" group="money" />
        <div className="card"><EmptyState icon={Lock} title="الصفحة غير متاحة لحسابك" hint="اشتراك المنصة خاص بأصحاب الأكاديميات والسناتر." /></div>
      </div>
    )
  }
  const upcoming = upcomingInvoice(subscription, plans.data || [])
  const problem = error || (invoices.error && !invoices.data ? invoices.error : '')
  const askUs = <a href={WHATSAPP_HREF} target="_blank" rel="noreferrer" className="btn-primary"><MessageCircle size={16} aria-hidden="true" /> كلّم فريق دروس</a>
  return (
    <div className="space-y-5">
      <PageHero title="تجديد الاشتراك" description="راجع الفاتورة، حوّل المبلغ، وابعت رقم العملية." actions={back} />
      <Notice tone="success">{sent && 'بيانات التحويل اتبعتت.'}</Notice>
      {problem && !loading ? <div className="card"><ErrorState message={problem} onRetry={() => { reload(); invoices.reload() }} /></div>
        : !loaded || !invoices.data ? <PageLoader />
          : !upcoming ? (
            <div className="card">
              <EmptyState icon={ReceiptText} action={askUs} title={isLegacy(subscription) ? 'مفيش اشتراك محتاج تجديد' : 'سعر خطتك لسه ماتحددش'}
                hint={isLegacy(subscription) ? 'حسابك شغال من قبل الخطط. لو عايز خطة كلّمنا.' : 'خطتك بسعر متفق عليه. كلّمنا نحدده قبل ما تحوّل.'} />
            </div>
          ) : <RenewalRequest upcoming={upcoming} invoices={invoices.data} onSent={() => { setSent(true); invoices.reload(); reload() }} />}
    </div>
  )
}
