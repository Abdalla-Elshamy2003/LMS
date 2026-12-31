import { useState } from 'react'
import { ArrowUpDown, Layers } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { findPlan, planPriceLabel, storageLabel, studentsLabel, teachersLabel } from '../plans'
import { SUBSCRIPTION_CAPABILITIES, pendingPlanChange, planChangeOptions } from '../subscription'
import { SectionCard, StatusChip } from './ApplicationPrimitives'
import PlanCatalogue from './PlanCatalogue'
import PlanComparisonTable from './PlanComparisonTable'
import PlanChangeRequestModal from './PlanChangeRequestModal'
import { PLAN_CHANGE_ANCHOR } from './SubscriptionOverview'

function OptionCard({ plan, current, scheduled, onRequest }) {
  const tag = current ? <StatusChip tone="brand">خطتك الحالية</StatusChip>
    : scheduled ? <StatusChip tone="brand">مجدولة{scheduled.effectiveDate && <> · {fmtDate(scheduled.effectiveDate)}</>}</StatusChip> : null
  return (
    <article className={`flex h-full flex-col rounded-xl border p-4 ${current ? 'border-brand-300 bg-brand-50' : scheduled ? 'border-dashed border-brand-300 bg-white' : 'border-ink-200 bg-white'}`}>
      <div className="flex items-center justify-between gap-2">
        <h4 className="font-display font-bold text-ink-900"><span dir="ltr">{plan.name}</span></h4>
        {tag}
      </div>
      <p className="mt-1 text-sm font-bold text-ink-600">{planPriceLabel(plan)}</p>
      <p className="mt-2 flex-1 text-xs leading-5 text-ink-600">
        {plan.custom
          ? 'عدد المدرسين والطلاب والمساحة حسب الاتفاق.'
          : `${teachersLabel(plan.teacherLimit)} · ${studentsLabel(plan.studentLimit)} · ${storageLabel(plan)}`}
      </p>
      {plan.custom ? (
        <button type="button" className="btn-soft mt-3 w-full" disabled={!SUBSCRIPTION_CAPABILITIES.canRequestPlanChange} title={SUBSCRIPTION_CAPABILITIES.reason}>
          طلب عرض سعر
        </button>
      ) : (
        // Opening the request dialog sends nothing; its own submit stays disabled until the endpoint exists.
        <button type="button" className="btn-soft mt-3 w-full" disabled={current || !!scheduled} onClick={() => onRequest(plan)}
          title={current ? undefined : scheduled ? 'التغيير لهذه الخطة مجدول بالفعل' : undefined}>
          {current ? 'خطتك الحالية' : scheduled ? 'التغيير مجدول' : 'طلب تغيير الخطة'}
        </button>
      )}
    </article>
  )
}

/**
 * The published plans the owner may ask to move to. `catalogue` is the plan resource from the subscription context. A request would go to Super Admin review
 * and change nothing immediately. A priced plan opens the request dialog (design 21), whose submit is disabled
 * until the endpoint exists; a plan the server already scheduled is marked instead (design 22).
 */
export default function PlanChangeOptions({ role, catalogue, currentPlanKey = null, subscription = null }) {
  const plans = catalogue.data || []
  const options = planChangeOptions(role, plans, currentPlanKey)
  const [target, setTarget] = useState(null)
  const scheduled = pendingPlanChange(subscription, plans)
  return (
    <SectionCard id={PLAN_CHANGE_ANCHOR} icon={ArrowUpDown} title="تغيير الخطة" aside={<span className="text-xs text-ink-500">ادفع دلوقتي والتغيير يتطبق في تاريخ السريان · {SUBSCRIPTION_CAPABILITIES.reason}</span>}>
      <PlanCatalogue resource={{ ...catalogue, data: catalogue.data && options.map((o) => o.plan) }}>{() => (<>
      <div className={`grid gap-3 sm:grid-cols-2 ${options.length > 3 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
        {options.map(({ plan, current }) => (
          <OptionCard key={plan.key} plan={plan} current={current} onRequest={setTarget}
            scheduled={scheduled?.toPlan?.key === plan.key && scheduled.stateKey !== 'REJECTED' ? scheduled : null} />
        ))}
      </div>
      <PlanChangeRequestModal open={!!target} onClose={() => setTarget(null)} currentPlan={findPlan(plans, currentPlanKey)} targetPlan={target} />
      <p className="mt-5 flex items-center gap-2 text-xs font-semibold text-ink-600"><Layers size={14} aria-hidden="true" /> مقارنة تفصيلية</p>
      <PlanComparisonTable plans={options.map((o) => o.plan)} framed={false} className="mt-2" />
      </>)}</PlanCatalogue>
    </SectionCard>
  )
}
