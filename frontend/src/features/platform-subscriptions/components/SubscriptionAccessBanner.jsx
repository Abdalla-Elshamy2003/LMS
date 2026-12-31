import { Link } from 'react-router-dom'
import { AlertOctagon, Hourglass, RefreshCw } from 'lucide-react'
import { ProgressBar } from '../../../components/ui'
import { fmtDate } from '../../../lib/format'
import { GRACE_PERIOD_DAYS, RESTRICTED_STATUSES, courseActionsLocked, graceState } from '../subscription'

const date = (iso) => (iso ? fmtDate(iso) : null)

/** Design 18: the seven-day grace period, read-only course management, courses still open to enrolled students. */
function GraceBanner({ subscription }) {
  const grace = graceState(subscription)
  const until = date(grace?.endsAt)
  return (
    <section role="status" aria-label="فترة السماح" className="rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-amber-200 bg-white text-amber-700"><Hourglass size={22} aria-hidden="true" /></span>
          <div className="min-w-0 text-amber-900">
            <p className="font-display font-bold">
              باقتك خلصت — عندك <span className="text-amber-700">{GRACE_PERIOD_DAYS} أيام سماح</span> للتجديد{until && <> (لحد {until})</>}
            </p>
            <p className="mt-1 text-sm leading-6">
              خلال فترة السماح حسابك <b>للعرض بس</b>: مش هتقدر تضيف كورس جديد أو تعدّل أو تعمل أي إجراء على الكورسات.
              كورساتك لسه ظاهرة للطلاب المشتركين، ومحتواها محفوظ.
            </p>
            {grace ? (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <ProgressBar value={(grace.daysLeft / grace.totalDays) * 100} color="bg-amber-500" className="max-w-xs" />
                <span className="text-xs font-bold">فاضل {grace.daysLeft} من {grace.totalDays} أيام</span>
              </div>
            ) : <p className="mt-2 text-xs text-amber-800">عدد الأيام المتبقية غير متاح حالياً.</p>}
          </div>
        </div>
        <Link to="/app/my-subscription" className="btn-primary"><RefreshCw size={16} aria-hidden="true" /> جدّد الاشتراك</Link>
      </div>
    </section>
  )
}

const RESTRICTED_COPY = {
  EXPIRED: { title: 'باقتك منتهية — فترة السماح خلصت من غير تجديد', cta: 'جدّد الاشتراك' },
  SUSPENDED: { title: `حسابك موقوف — الباقة ما اتجددتش خلال الـ ${GRACE_PERIOD_DAYS} أيام سماح`, cta: 'جدّد وفعّل الحساب' },
}

/**
 * Design 19: after the grace period. Course management is shown as stopped; nothing is deleted or hidden. What
 * students can still reach during a suspension is decided by the server, so the banner states the agreed rule
 * without asserting it, and notes that this is the platform subscription, not an account block.
 */
function RestrictedBanner({ subscription }) {
  const copy = RESTRICTED_COPY[subscription.status]
  const ended = date(subscription.graceEndsAt)
  return (
    <section role="status" aria-label="الاشتراك موقوف" className="rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-rose-200 bg-white text-rose-700"><AlertOctagon size={22} aria-hidden="true" /></span>
          <div className="min-w-0 text-rose-900">
            <p className="font-display font-bold">{copy.title}{ended && <> (انتهت {ended})</>}</p>
            <p className="mt-1 text-sm leading-6">
              كل الإجراءات على الكورسات واقفة لحد ما تجدّد. <b>كورساتك مش بتتحذف ومحتواها محفوظ</b>، والطلاب المشتركين بيفضلوا
              محتفظين بالوصول حسب القواعد المتفق عليها. قبول اشتراكات جديدة أثناء الإيقاف بيحدده الخادم.
            </p>
            <p className="mt-1 text-xs text-rose-800">ده إيقاف خاص باشتراك المنصة، ومختلف عن حظر الحسابات.</p>
          </div>
        </div>
        <Link to="/app/my-subscription" className="btn-danger">
          <RefreshCw size={16} aria-hidden="true" /> {copy.cta}
        </Link>
      </div>
    </section>
  )
}

/**
 * The subscription-restriction banner for a teacher's courses page and dashboard. Renders nothing unless the
 * server sent GRACE, EXPIRED or SUSPENDED and said course management is locked (the banner states that it is): a missing subscription, a legacy owner or a failed load shows no banner.
 */
export default function SubscriptionAccessBanner({ subscription = null }) {
  if (!courseActionsLocked(subscription) || !RESTRICTED_STATUSES.includes(subscription.status)) return null
  return subscription.status === 'GRACE' ? <GraceBanner subscription={subscription} /> : <RestrictedBanner subscription={subscription} />
}
