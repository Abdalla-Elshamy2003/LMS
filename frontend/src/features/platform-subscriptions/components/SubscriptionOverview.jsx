import { Link } from 'react-router-dom'
import { ArrowUpCircle, CalendarClock, Gift, RefreshCw, Receipt } from 'lucide-react'
import { fmtDate } from '../../../lib/format'
import { BONUS_RULE, fmtPlanMoney, planPriceLabel, storageShort, studentsLabel, teachersLabel } from '../plans'
import { UNAVAILABLE } from '../applications'
import { isLegacy, renewalDayNote } from '../subscription'
import { Field } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'

const dateOrNull = (iso) => (iso ? fmtDate(iso) : null)

const SUBTITLE = {
  TEACHER: 'إيجار منصة دروس الشهري لأكاديميتك',
  CENTER_ADMIN: 'إيجار منصة دروس الشهري لسنترك',
}

/** Where the two hero actions lead: the renewal page (design 15) and the plan-change section below. */
export const RENEW_PATH = '/app/my-subscription/renew'
export const PLAN_CHANGE_ANCHOR = 'plan-change'

/** One summary fact: a date or a short status in words, so it stays a labelled field rather than a big StatTile figure. */
function Tile({ icon: Icon, tint, children }) {
  return (
    <div className="card flex items-start gap-3 p-4 sm:p-5">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tint}`}><Icon size={18} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/** The plan's limits in one line ("499 ج.م / شهرياً · مدرس واحد · 100 طالب نشط · 100 GB"), from the catalogue. */
function planLine(plan, agreed) {
  if (plan.custom) return agreed == null ? planPriceLabel(plan) : <>{fmtPlanMoney(agreed)} في الشهر بالاتفاق</>
  return <>{planPriceLabel(plan)} · {teachersLabel(plan.teacherLimit)} · {studentsLabel(plan.studentLimit)} · <span dir="ltr">{storageShort(plan)}</span></>
}

/**
 * Design 12: the navy plan hero with its two actions, then the summary tiles. `subscription` is toSubscription()'s
 * result, null while unknown. An owner from before the plans (LEGACY) has no subscription recorded: nothing to renew
 * or to move from, so neither action is offered.
 */
export default function SubscriptionOverview({ role, subscription = null }) {
  const plan = subscription?.plan
  const none = isLegacy(subscription)
  // Design 22: the agreed wording for a renewal day that shorter months lack; the server still sets the date.
  const renewalNote = renewalDayNote(subscription?.nextRenewalDate)
  return (
    <div className="space-y-4">
      <section className="ink-field-navy overflow-hidden rounded-3xl p-6 sm:p-8" aria-label="خطتك الحالية">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0">
            <div className="w-fit rounded-full bg-white p-0.5"><SubscriptionStatusBadge status={subscription?.status} /></div>
            <p className="mt-3 text-sm text-white/70">{SUBTITLE[role]}</p>
            <h2 className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">
              {plan || subscription?.planCode ? <bdi>{plan?.name || subscription.planCode}</bdi> : none ? 'مفيش اشتراك مسجل' : <>الخطة الحالية <span className="text-white/60">{UNAVAILABLE}</span></>}
            </h2>
            <p className="mt-2 text-sm text-white/80">{plan ? planLine(plan, subscription.upcomingInvoice?.baseAmount) : none ? 'حسابك شغال عادي. لما فريق دروس يسجّل خطتك هتلاقي مواعيدها هنا.' : 'سعر الخطة وحدودها غير متاحين حالياً'}</p>
          </div>
          {!none && <div className="hero-actions flex flex-wrap gap-2">
            <a href={`#${PLAN_CHANGE_ANCHOR}`} className="btn-primary">
              <ArrowUpCircle size={18} aria-hidden="true" /> تغيير الخطة
            </a>
            <Link to={RENEW_PATH} className="btn-ghost">
              <RefreshCw size={18} aria-hidden="true" /> تجديد الاشتراك
            </Link>
          </div>}
        </div>
      </section>

      {!none && <div className="grid gap-3 md:grid-cols-3">
        <Tile icon={CalendarClock} tint="bg-brand-50 text-brand-700">
          <Field label="نهاية الفترة الحالية" value={dateOrNull(subscription?.currentPeriodEnd)} />
          {subscription?.currentPeriodStart && <p className="mt-1 text-xs text-ink-500">بدأت {fmtDate(subscription.currentPeriodStart)}</p>}
          {subscription?.status === 'GRACE' && subscription.graceEndsAt && <p className="mt-1 text-xs text-ink-500">فترة السماح لحد {fmtDate(subscription.graceEndsAt)}</p>}
          {renewalNote && <p className="mt-1 text-xs text-ink-500">{renewalNote}</p>}
        </Tile>
        <Tile icon={Gift} tint="bg-sun-50 text-sun-700">
          <Field label="مكافأة أول دفعة" value={subscription?.bonusAppliedAt ? `أُضيفت ${fmtDate(subscription.bonusAppliedAt)}` : subscription ? 'مش مضافة للاشتراك ده' : null} />
          <p className="mt-1 text-xs text-ink-500">{BONUS_RULE}</p>
        </Tile>
        <Tile icon={Receipt} tint="bg-emerald-50 text-emerald-700"><Field label="آخر دفعة مؤكدة" value={dateOrNull(subscription?.lastConfirmedPaymentAt)} /></Tile>
      </div>}
    </div>
  )
}
