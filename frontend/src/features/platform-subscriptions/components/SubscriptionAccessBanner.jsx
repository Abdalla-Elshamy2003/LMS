import { Link } from 'react-router-dom'
import { AlertOctagon, Hourglass, MessageCircle, RefreshCw } from 'lucide-react'
import { ProgressBar } from '../../../components/ui'
import { fmtDate } from '../../../lib/format'
import { WHATSAPP_HREF } from '../../marketing/contactChannels'
import { RESTRICTED_STATUSES, courseActionsLocked, graceState } from '../subscription'
import { RENEW_PATH } from './SubscriptionOverview'

/** What a locked subscription stops, for a teacher's academy and for a center. Students are never cut off by it. */
const LOCKED = {
  TEACHER: 'تعديل الكورسات والامتحانات والواجبات مقفول. طلابك شغالين عادي ومحتواك محفوظ.',
  CENTER_ADMIN: 'إضافة المدرسين والمجموعات وتعديلها مقفولة. الحضور والحسابات شغالين عادي وبياناتك محفوظة.',
}

/** Title and tone per status. Only an administrator ends a pause, so it asks the owner to get in touch, not to pay. */
function look(subscription, grace) {
  const ended = subscription.graceEndsAt && fmtDate(subscription.graceEndsAt)
  if (subscription.status === 'GRACE') {
    return { icon: Hourglass, box: 'border-amber-200 bg-amber-50', chip: 'border-amber-200 text-amber-700', text: 'text-amber-900', title: <>اشتراكك خلص. قدامك {grace ? `${grace.daysLeft} من ${grace.totalDays} أيام سماح` : 'فترة سماح'} تجدّد فيهم{ended && <> (لحد {ended})</>}</> }
  }
  const box = { icon: AlertOctagon, box: 'border-rose-200 bg-rose-50', chip: 'border-rose-200 text-rose-700', text: 'text-rose-900' }
  if (subscription.status === 'SUSPENDED') return { ...box, paused: true, title: 'فريق دروس وقّف اشتراكك مؤقتاً' }
  return { ...box, title: <>اشتراكك منتهي وفترة السماح خلصت{ended && <> ({ended})</>}</> }
}

/**
 * The subscription-restriction banner (designs 18 and 19) for the courses page, the dashboard and «اشتراكي». Renders
 * nothing unless the server said course management is locked: a legacy owner or a failed load shows no banner.
 */
export default function SubscriptionAccessBanner({ subscription = null, role = 'TEACHER' }) {
  if (!courseActionsLocked(subscription) || !RESTRICTED_STATUSES.includes(subscription.status)) return null
  const grace = graceState(subscription)
  const l = look(subscription, grace)
  return (
    <section role="status" aria-label="حالة الاشتراك" className={`rounded-2xl border p-4 sm:p-5 ${l.box}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border bg-white ${l.chip}`}><l.icon size={22} aria-hidden="true" /></span>
          <div className={`min-w-0 ${l.text}`}>
            <p className="font-display font-bold">{l.title}</p>
            {l.paused && subscription.pauseReason && <p className="mt-1 text-sm font-semibold">السبب: {subscription.pauseReason}</p>}
            <p className="mt-1 text-sm leading-6">{LOCKED[role]}</p>
            {grace && <ProgressBar value={(grace.daysLeft / grace.totalDays) * 100} color="bg-amber-500" className="mt-3 max-w-xs" />}
          </div>
        </div>
        {l.paused
          ? <a href={WHATSAPP_HREF} target="_blank" rel="noreferrer" className="btn-ghost"><MessageCircle size={16} aria-hidden="true" /> كلّم فريق دروس</a>
          : <Link to={RENEW_PATH} className="btn-primary"><RefreshCw size={16} aria-hidden="true" /> جدّد الاشتراك</Link>}
      </div>
    </section>
  )
}
