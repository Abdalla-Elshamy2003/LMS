import { CalendarClock, Gift, Receipt, Wallet } from 'lucide-react'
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

function Tile({ icon: Icon, children }) {
  return (
    <div className="card flex items-start gap-3 p-4">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600"><Icon size={18} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

/**
 * The hero banner and the three summary tiles. `subscription` is the future GET /api/me/platform-subscription
 * response; it is null today, so the plan, status and dates read "غير متاح". The plan is never guessed.
 */
export default function SubscriptionOverview({ role, subscription = null }) {
  const plan = planByKey(subscription?.planKey)
  // Design 22: the agreed wording for a renewal day that shorter months lack; the server still sets the date.
  const renewalNote = renewalDayNote(subscription?.nextRenewalDate)
  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b2e47] via-[#0a2335] to-[#05111c] p-6 text-white shadow-card">
        <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[#0e7490]/40 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-sm text-sky-100/80"><Wallet size={16} aria-hidden="true" /> {SUBTITLE[role]}</p>
            <h2 className="mt-2 text-2xl font-black">
              {plan ? <>خطة <span dir="ltr">{plan.name}</span></> : <>الخطة الحالية <span className="text-sky-100/70">{UNAVAILABLE}</span></>}
            </h2>
            <p className="mt-1 text-sm text-sky-100/80">{plan ? planPriceLabel(plan) : 'السعر يظهر بعد ربط بيانات الاشتراك'}</p>
          </div>
          <SubscriptionStatusBadge status={subscription?.status} />
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-3">
        <Tile icon={CalendarClock}>
          <Field label="موعد التجديد القادم" value={dateOrNull(subscription?.nextRenewalDate)} />
          {renewalNote && <p className="mt-1 text-xs text-ink-400">{renewalNote}</p>}
        </Tile>
        <Tile icon={Gift}>
          <Field label="مكافأة أول دفعة" value={subscription?.bonusAppliedAt ? `أُضيفت ${fmtDate(subscription.bonusAppliedAt)}` : null} />
          <p className="mt-1 text-xs text-ink-400">{BONUS_RULE}</p>
        </Tile>
        <Tile icon={Receipt}><Field label="آخر دفعة مؤكدة" value={dateOrNull(subscription?.lastConfirmedPaymentAt)} /></Tile>
      </div>
    </div>
  )
}
