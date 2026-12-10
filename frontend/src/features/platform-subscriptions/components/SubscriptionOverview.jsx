import { CalendarClock, Gift, Receipt, Wallet } from 'lucide-react'
import { Card } from '../../../components/ui'
import { fmtDate } from '../../../lib/format'
import { BONUS_RULE, planByKey, planPriceLabel } from '../plans'
import { UNAVAILABLE } from '../applications'
import { renewalDayNote } from '../subscription'
import { Field } from './ApplicationPrimitives'
import SubscriptionStatusBadge from './SubscriptionStatusBadge'

const dateOrNull = (iso) => (iso ? fmtDate(iso) : null)

const SUBTITLE = {
  TEACHER: 'إيجار منصة دروس الشهري لأكاديميتك',
  CENTER_ADMIN: 'إيجار منصة دروس الشهري لسنترك',
}

/** One summary fact: a date or a short status in words, so it stays a labelled field rather than a big StatTile figure. */
function Tile({ icon: Icon, children }) {
  return (
    <div className="card flex items-start gap-3 p-4 sm:p-5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700"><Icon size={18} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/**
 * The plan card (a flat theme card carrying the droos mark) and the three summary tiles. `subscription` is the future GET /api/me/platform-subscription
 * response; it is null today, so the plan, status and dates read "غير متاح". The plan is never guessed.
 */
export default function SubscriptionOverview({ role, subscription = null }) {
  const plan = planByKey(subscription?.planKey)
  // Design 22: the agreed wording for a renewal day that shorter months lack; the server still sets the date.
  const renewalNote = renewalDayNote(subscription?.nextRenewalDate)
  return (
    <div className="space-y-4">
      <Card as="section" mark ink="brand">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Wallet size={22} aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="text-sm text-ink-600">{SUBTITLE[role]}</p>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-ink-900">
                {plan ? <>خطة <span dir="ltr">{plan.name}</span></> : <>الخطة الحالية <span className="text-ink-500">{UNAVAILABLE}</span></>}
              </h2>
              <p className="mt-1 text-sm text-ink-600">{plan ? planPriceLabel(plan) : 'السعر يظهر بعد ربط بيانات الاشتراك'}</p>
            </div>
          </div>
          <SubscriptionStatusBadge status={subscription?.status} />
        </div>
      </Card>

      <div className="grid gap-3 md:grid-cols-3">
        <Tile icon={CalendarClock}>
          <Field label="موعد التجديد القادم" value={dateOrNull(subscription?.nextRenewalDate)} />
          {renewalNote && <p className="mt-1 text-xs text-ink-500">{renewalNote}</p>}
        </Tile>
        <Tile icon={Gift}>
          <Field label="مكافأة أول دفعة" value={subscription?.bonusAppliedAt ? `أُضيفت ${fmtDate(subscription.bonusAppliedAt)}` : null} />
          <p className="mt-1 text-xs text-ink-500">{BONUS_RULE}</p>
        </Tile>
        <Tile icon={Receipt}><Field label="آخر دفعة مؤكدة" value={dateOrNull(subscription?.lastConfirmedPaymentAt)} /></Tile>
      </div>
    </div>
  )
}
