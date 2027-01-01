import { Lock } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EmptyState, ErrorState, PageLoader } from '../components/ui'
import PageHero from '../components/shell/PageHero'
import { Notice } from '../features/_shared'
import { canViewSubscription, pendingPlanChange, upcomingInvoice } from '../features/platform-subscriptions/subscription'
import { usePlatformSubscription } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import ScheduledPlanChangeBanner from '../features/platform-subscriptions/components/ScheduledPlanChangeBanner'
import SubscriptionOverview from '../features/platform-subscriptions/components/SubscriptionOverview'
import UsageMeters from '../features/platform-subscriptions/components/UsageMeters'
import RenewalInfo from '../features/platform-subscriptions/components/RenewalInfo'
import BillingHistory from '../features/platform-subscriptions/components/BillingHistory'
import PlanChangeOptions from '../features/platform-subscriptions/components/PlanChangeOptions'

/**
 * «اشتراكي»: the platform rental of a TEACHER or CENTER_ADMIN. Routes have no role guard, so any other role that
 * opens the URL gets a notice instead. The plan, status and dates come from the shared subscription context; usage,
 * invoices, renewal and plan change have no endpoint yet and read "غير متاح".
 */
export default function MySubscription() {
  const { user } = useAuth()
  const role = user?.role
  const { subscription, usage, invoices, plans, loading, loaded, error, reload, notOwner } = usePlatformSubscription()
  if (!canViewSubscription(role) || notOwner) {
    // Off this role's menu, so the header cannot read the menu item: it is named here instead.
    return (
      <div className="space-y-5">
        <PageHero title="اشتراكي" group="money" />
        <div className="card"><EmptyState icon={Lock} title="الصفحة غير متاحة لحسابك" hint="اشتراك المنصة خاص بأصحاب الأكاديميات والسناتر." /></div>
      </div>
    )
  }

  if (!loaded && (loading || error)) {
    return (
      <div className="space-y-5">
        <PageHero />
        {loading ? <PageLoader /> : <div className="card"><ErrorState message={error} onRetry={reload} /></div>}
      </div>
    )
  }

  const published = plans.data || []
  return (
    <div className="space-y-5">
      {/* Title, description and picture come from the «اشتراكي» menu item and the user's role. */}
      <PageHero />
      <Notice tone="info"><span className="font-normal">الاستهلاك والفواتير والتجديد وتغيير الخطة لسه غير متاحين من هنا.</span></Notice>
      {/* Design 22: a plan change the server scheduled, with its effective date and payment state. */}
      <ScheduledPlanChangeBanner change={pendingPlanChange(subscription, published)} />
      {/* Design 12, top to bottom: the plan hero and its tiles, usage beside the next invoice, then the invoice history. */}
      <SubscriptionOverview role={role} subscription={subscription} none={loaded && !subscription} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <UsageMeters role={role} usage={usage} stacked />
        <RenewalInfo subscription={subscription} usage={usage} upcoming={upcomingInvoice(subscription, published)} />
      </div>
      <BillingHistory role={role} invoices={invoices} />
      {/* «ترقية الخطة» in the hero scrolls here; «تجديد الاشتراك» opens its own page (design 15). */}
      <PlanChangeOptions role={role} catalogue={plans} currentPlanKey={subscription?.planKey} subscription={subscription} />
    </div>
  )
}
