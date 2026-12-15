import { CalendarClock, KeyRound, RefreshCw, Wallet } from 'lucide-react'
import { Spinner } from '../../components/ui'
import { fmtDay, monthsLabel, planLabel, planPrice } from '../../lib/subscriptions'
import PaymentIcon, { METHOD_META } from '../../components/payments/PaymentIcon'

const SURFACE = {
  running: 'border-emerald-200 bg-emerald-50/50',
  waiting: 'border-amber-200 bg-amber-50/50',
  idle: 'border-ink-200 bg-white',
}

function payLabel(p) {
  if (p.paymentStatus === 'SUBMITTED') return 'عدّل بيانات الدفع'
  if (p.paymentStatus === 'REJECTED') return 'ابعت الدفع تاني'
  return p.renewalPending ? 'ادفع التجديد' : 'ادفع دلوقتي'
}

function PlanState({ p, running }) {
  if (running) {
    return (
      <>
        <p className="mt-1 text-sm font-bold text-ink-900">من {fmtDay(p.startsAt)} لحد {fmtDay(p.endsAt)}</p>
        <p className={`tabular mt-1 text-xs font-semibold ${p.daysLeft <= 7 ? 'text-amber-800' : 'text-emerald-700'}`}>باقي {p.daysLeft.toLocaleString('ar-EG')} يوم</p>
      </>
    )
  }
  if (p.status === 'ENDED' || p.status === 'CANCELLED') {
    return <p className="mt-1 text-sm font-bold text-ink-900">{p.status === 'CANCELLED' ? 'اتوقف' : 'خلص'} يوم {fmtDay(p.endsAt)}</p>
  }
  if (p.status === 'PENDING') return <p className="mt-1 text-sm font-bold text-amber-800">مستني الدفع</p>
  return <p className="mt-1 text-sm font-bold text-ink-900">كل كورسات السنة لمدة {monthsLabel(p.months)}</p>
}

/** One year-and-subject subscription: its dates while it runs, or how to subscribe, pay or renew. */
export default function PlanCard({ p, busy, onSubscribe, onPay, onCode }) {
  const running = p.status === 'ACTIVE'
  const waiting = p.status === 'PENDING' || p.renewalPending
  const surface = running ? SURFACE.running : waiting ? SURFACE.waiting : SURFACE.idle
  return (
    <li className={`rounded-2xl border p-4 ${surface}`}>
      <div className="flex items-start gap-3">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${running ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-50 text-brand-700'}`}><CalendarClock size={19} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-bold text-ink-900">اشتراك {planLabel(p)}</h3>
          <PlanState p={p} running={running} />
          <p className="mt-1 text-xs text-ink-600">{planPrice(p)}</p>
        </div>
      </div>
      {waiting && p.paymentStatus === 'SUBMITTED' && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-white p-2.5 text-xs font-semibold text-amber-800">
          <PaymentIcon code={p.paymentMethod} size={22} /> بعتّ الدفع بـ{METHOD_META[p.paymentMethod]?.label || ''} — الإدارة بتراجعه
        </p>
      )}
      {waiting && p.paymentStatus === 'REJECTED' && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-2.5 text-xs font-semibold leading-6 text-rose-700">الدفع ما اتأكدش: {p.paymentNote} — ابعته تاني.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {waiting ? (
          <>
            <button type="button" onClick={onPay} className={`${p.paymentStatus === 'SUBMITTED' ? 'btn-soft' : 'btn-primary'} flex-1`}>
              <Wallet size={15} aria-hidden="true" /> {payLabel(p)}
            </button>
            <button type="button" onClick={onCode} className="btn-ghost"><KeyRound size={14} aria-hidden="true" /> معايا الكود</button>
          </>
        ) : p.active !== false && (
          <>
            <button type="button" disabled={busy} onClick={onSubscribe} className={running ? 'btn-ghost' : 'btn-primary flex-1'}>
              {busy ? <Spinner className="h-4 w-4 border-current/40 border-t-current" /> : running ? <><RefreshCw size={14} aria-hidden="true" /> جدّد بدري</> : p.status === 'NONE' ? 'اشترك' : <><RefreshCw size={14} aria-hidden="true" /> جدّد الاشتراك</>}
            </button>
            {/* Paid the teacher in hand and got a code: no need to ask to subscribe first. */}
            <button type="button" onClick={onCode} className="btn-ghost"><KeyRound size={14} aria-hidden="true" /> معايا كود</button>
          </>
        )}
      </div>
    </li>
  )
}
