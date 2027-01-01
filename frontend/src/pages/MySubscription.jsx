import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Lock, MessageCircle } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EmptyState, ErrorState, PageLoader, Resource, SkeletonList } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import { Notice } from '../features/_shared'
import { WHATSAPP_HREF } from '../features/marketing/contactChannels'
import { canViewSubscription, isLegacy, pendingPlanChange, upcomingInvoice } from '../features/platform-subscriptions/subscription'
import { usePlatformSubscription, useSubscriptionDetails } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import SubscriptionAccessBanner from '../features/platform-subscriptions/components/SubscriptionAccessBanner'
import ScheduledPlanChangeBanner from '../features/platform-subscriptions/components/ScheduledPlanChangeBanner'
import SubscriptionOverview from '../features/platform-subscriptions/components/SubscriptionOverview'
import UsageMeters from '../features/platform-subscriptions/components/UsageMeters'
import RenewalInfo from '../features/platform-subscriptions/components/RenewalInfo'
import BillingHistory from '../features/platform-subscriptions/components/BillingHistory'
import PlanChangeOptions from '../features/platform-subscriptions/components/PlanChangeOptions'

/**
 * «اشتراكي»: the platform rental of a TEACHER or CENTER_ADMIN. Routes have no role guard, so any other role that
 * opens the URL gets a notice instead. The plan, status and dates come from the shared subscription context; usage and
 * invoices load here and fail on their own, leaving the rest readable.
 */
export default function MySubscription() {
  const { user } = useAuth()
  const role = user?.role
  const { hash } = useLocation()
  const { subscription, plans, loading, loaded, error, reload, notOwner } = usePlatformSubscription()
  const allowed = canViewSubscription(role) && !notOwner
  const { usage, invoices } = useSubscriptionDetails(allowed && loaded)
  const [done, setDone] = useState('')
  // A link to #plan-change arrives before the section exists, so the browser cannot scroll to it on its own.
  useEffect(() => { if (loaded && hash) document.getElementById(hash.slice(1))?.scrollIntoView() }, [loaded, hash])

  if (!allowed) {
    // Off this role's menu, so the header cannot read the menu item: it is named here instead.
    return (
      <div className="space-y-5">
        <PageHero title="اشتراكي" group="money" />
        <div className="card"><EmptyState icon={Lock} title="الصفحة غير متاحة لحسابك" hint="اشتراك المنصة خاص بأصحاب الأكاديميات والسناتر." /></div>
      </div>
    )
  }
  if (!loaded) {
    return (
      <div className="space-y-5">
        <PageHero />
        {error && !loading ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : <PageLoader />}
      </div>
    )
  }

  const published = plans.data || []
  const changed = (message) => { setDone(message); reload(); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  return (
    <div className="space-y-5">
      {/* Title, description and picture come from the «اشتراكي» menu item and the user's role. */}
      <PageHero />
      <Notice tone="success">{done}</Notice>
      <SubscriptionAccessBanner subscription={subscription} role={role} />
      {isLegacy(subscription) && (
        <Notice tone="info">
          حسابك من قبل الخطط، فمفيش عليه إيجار مسجل ومفيش حاجة مقفولة. لو عايز خطة،{' '}
          <a href={WHATSAPP_HREF} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4"><MessageCircle size={14} aria-hidden="true" /> كلّم فريق دروس</a>.
        </Notice>
      )}
      {/* Design 22: the open plan change, waiting for Droos or for the renewal that starts it. */}
      <ScheduledPlanChangeBanner change={pendingPlanChange(subscription, published)} onCancelled={changed} />
      {/* Design 12, top to bottom: the plan hero and its tiles, usage beside the next invoice, then the invoice history. */}
      <SubscriptionOverview role={role} subscription={subscription} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Resource resource={usage} skeleton={<SkeletonList rows={3} />}>{(data) => <UsageMeters role={role} usage={data} stacked />}</Resource>
        <RenewalInfo subscription={subscription} upcoming={upcomingInvoice(subscription, published)} />
      </div>
      <Resource resource={invoices} skeleton={<SkeletonList rows={3} />} isEmpty={() => false}>{(data) => <BillingHistory role={role} invoices={data} plans={published} />}</Resource>
      {/* «تغيير الخطة» in the hero scrolls here; «تجديد الاشتراك» opens its own page (design 15). */}
      <PlanChangeOptions role={role} catalogue={plans} subscription={subscription} onChanged={changed} />
    </div>
  )
}
