import { useState } from 'react'
import { ArrowUpDown, Layers } from 'lucide-react'
import { findPlan, planPriceLabel, storageLabel, studentsLabel, teachersLabel } from '../plans'
import { isLegacy, pendingPlanChange, planChangeOptions } from '../subscription'
import { SectionCard, StatusChip } from './ApplicationPrimitives'
import PlanCatalogue from './PlanCatalogue'
import PlanComparisonTable from './PlanComparisonTable'
import PlanChangeRequestModal from './PlanChangeRequestModal'
import { PLAN_CHANGE_ANCHOR } from './SubscriptionOverview'

function OptionCard({ plan, current, change, canAsk, onRequest }) {
  const asked = change?.toPlan?.key === plan.key
  return (
    <article className={`flex h-full flex-col rounded-xl border p-4 ${current ? 'border-brand-300 bg-brand-50' : asked ? 'border-dashed border-brand-300 bg-white' : 'border-ink-200 bg-white'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display font-bold text-ink-900"><bdi>{plan.name}</bdi></h4>
        {current ? <StatusChip tone="brand">خطتك الحالية</StatusChip> : asked && change.state && <StatusChip tone={change.state.tone}>{change.state.label}</StatusChip>}
      </div>
      <p className="mt-1 text-sm font-bold text-ink-600">{planPriceLabel(plan)}</p>
      <p className="mt-2 flex-1 text-xs leading-5 text-ink-600">
        {plan.custom ? 'عدد المدرسين والطلاب والمساحة حسب الاتفاق.' : `${teachersLabel(plan.teacherLimit)} · ${studentsLabel(plan.studentLimit)} · ${storageLabel(plan)}`}
      </p>
      {canAsk && !current && !asked && (
        <button type="button" className="btn-soft mt-3 w-full" disabled={!!change} title={change ? 'عندك طلب مفتوح. الغيه الأول.' : undefined} onClick={() => onRequest(plan)}>
          {plan.custom ? 'اطلب عرض سعر' : 'اطلب الخطة دي'}
        </button>
      )}
    </article>
  )
}

/**
 * The published plans the owner may ask to move to. A request goes to Droos and changes nothing by itself. One can be
 * open at a time; an owner with no subscription recorded can compare the plans but has nothing to move from.
 */
export default function PlanChangeOptions({ role, catalogue, subscription = null, onChanged }) {
  const plans = catalogue.data || []
  const currentKey = subscription?.planKey || null
  const options = planChangeOptions(role, plans, currentKey)
  const [target, setTarget] = useState(null)
  const canAsk = Boolean(subscription) && !isLegacy(subscription)
  return (
    <SectionCard id={PLAN_CHANGE_ANCHOR} icon={ArrowUpDown} title={canAsk ? 'تغيير الخطة' : 'خطط دروس'}
      aside={canAsk && <span className="text-xs text-ink-600">الخطة الجديدة بتبدأ مع التجديد الجاي</span>}>
      <PlanCatalogue resource={{ ...catalogue, data: catalogue.data && options.map((o) => o.plan) }}>{() => (<>
        <div className={`grid gap-3 sm:grid-cols-2 ${options.length > 3 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
          {options.map(({ plan, current }) => (
            <OptionCard key={plan.key} plan={plan} current={current} change={pendingPlanChange(subscription, plans)} canAsk={canAsk} onRequest={setTarget} />
          ))}
        </div>
        <p className="mt-5 flex items-center gap-2 text-xs font-semibold text-ink-600"><Layers size={14} aria-hidden="true" /> مقارنة تفصيلية</p>
        <PlanComparisonTable plans={options.map((o) => o.plan)} framed={false} className="mt-2" />
      </>)}</PlanCatalogue>
      {target && (
        <PlanChangeRequestModal currentPlan={findPlan(plans, currentKey)} targetPlan={target} periodEnd={subscription?.currentPeriodEnd}
          onClose={() => setTarget(null)} onSent={() => { setTarget(null); onChanged('طلبك وصل لفريق دروس.') }} />
      )}
    </SectionCard>
  )
}
