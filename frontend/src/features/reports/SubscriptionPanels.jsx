import { AlarmClock, CalendarClock } from 'lucide-react'
import { Card, Spinner } from '../../components/ui'
import { fmtDay } from '../../lib/subscriptions'

const subTitle = (s) => `${s.year}${s.subject ? ` — ${s.subject}` : ''}`
const endsIn = (days) => (days <= 0 ? 'النهارده' : days === 1 ? 'بكرة' : 'بعد يومين')

/** A subscription that ends within two days and has no renewal waiting: the renew action comes first. */
export function EndingSoon({ sub, busy, onRenew }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-800"><AlarmClock size={22} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-extrabold text-amber-900">اشتراك {subTitle(sub)} بيخلص {endsIn(sub.daysLeft)}</p>
        <p className="text-xs leading-6 text-amber-900">مع {sub.teacher} — آخر يوم {fmtDay(sub.endsAt)}. جدّد دلوقتي والمدة الجديدة بتبدأ بعد ما الحالية تخلص، فمش هتخسر أي يوم.</p>
      </div>
      <button type="button" disabled={busy} onClick={() => onRenew(sub)} className="btn-primary w-full sm:w-auto">
        {busy ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : 'جدّد الاشتراك'}
      </button>
    </div>
  )
}

/** The subscriptions currently running, each with its end date and days left. */
export function RunningSubscriptions({ subs, busyPlanId, onRenew }) {
  if (subs.length === 0) return null
  return (
    <section>
      <h2 className="section-title mb-3">اشتراكاتك الشغالة</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {subs.map((s) => (
          <Card as="li" key={s.planId} mark ink="mint" padding="p-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><CalendarClock size={19} aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink-900">{subTitle(s)}</p>
                <p className="text-xs text-ink-600">{s.teacher}</p>
              </div>
            </div>
            <dl className="mt-3 flex items-center justify-between gap-2 border-t border-ink-100 pt-3">
              <dt className="text-xs text-ink-600">بيخلص يوم</dt>
              <dd className="text-sm font-bold text-ink-900">{fmtDay(s.endsAt)}</dd>
            </dl>
            <div className="mt-2 flex min-h-[36px] items-center justify-between gap-2">
              <p className={`text-xs font-bold ${s.daysLeft <= 7 ? 'text-amber-700' : 'text-emerald-700'}`}>باقي {Number(s.daysLeft).toLocaleString('ar-EG')} يوم</p>
              {!s.renewalPending && <button type="button" disabled={busyPlanId === s.planId} onClick={() => onRenew(s)} className="btn-ghost btn-sm">جدّد بدري</button>}
            </div>
          </Card>
        ))}
      </ul>
    </section>
  )
}
