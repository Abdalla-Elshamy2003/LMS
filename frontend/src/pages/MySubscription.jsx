import { Info, Lock } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EmptyState } from '../components/ui'
import { canViewSubscription, pendingPlanChange, upcomingInvoice } from '../features/platform-subscriptions/subscription'
import { usePlatformSubscription } from '../features/platform-subscriptions/PlatformSubscriptionContext'
import ScheduledPlanChangeBanner from '../features/platform-subscriptions/components/ScheduledPlanChangeBanner'
import SubscriptionOverview from '../features/platform-subscriptions/components/SubscriptionOverview'
import UsageMeters from '../features/platform-subscriptions/components/UsageMeters'
import RenewalInfo from '../features/platform-subscriptions/components/RenewalInfo'
import BillingHistory from '../features/platform-subscriptions/components/BillingHistory'
import PlanChangeOptions from '../features/platform-subscriptions/components/PlanChangeOptions'
import RenewalRequest from '../features/platform-subscriptions/components/RenewalRequest'

/**
 * «اشتراكي»: the platform rental of a TEACHER or CENTER_ADMIN. Routes have no role guard, so any other role that
 * opens the URL gets a notice instead. The data comes from the shared subscription context, which is unavailable
 * until an endpoint exists, so every value reads "غير متاح". Integration will load the subscription, usage and
 * invoices into the context's provider (PlatformSubscriptionContext.jsx) and this page needs no further change.
 */
export default function MySubscription() {
  const { user } = useAuth()
  const role = user?.role
  const { subscription, usage, invoices } = usePlatformSubscription()
  if (!canViewSubscription(role)) {
    return <div className="card"><EmptyState icon={Lock} title="الصفحة غير متاحة لحسابك" hint="اشتراك المنصة خاص بحسابات المدرسين والسناتر." /></div>
  }

  return (
    <div className="space-y-5">
      {!subscription && (
        <p className="flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          بيانات اشتراكك واستخدامك وفواتيرك غير متاحة بعد، وستظهر هنا بعد ربط الواجهة الخلفية.
        </p>
      )}
      {/* Design 22: a plan change the server scheduled, with its effective date and payment state. */}
      <ScheduledPlanChangeBanner change={pendingPlanChange(subscription)} />
      <SubscriptionOverview role={role} subscription={subscription} />
      <UsageMeters role={role} usage={usage} />
      <div className="grid gap-5 xl:grid-cols-2">
        <RenewalInfo subscription={subscription} usage={usage} upcoming={upcomingInvoice(subscription)} />
        <BillingHistory role={role} invoices={invoices} />
      </div>
      <RenewalRequest subscription={subscription} usage={usage} invoices={invoices} />
      <PlanChangeOptions role={role} currentPlanKey={subscription?.planKey} subscription={subscription} />
    </div>
  )
}
