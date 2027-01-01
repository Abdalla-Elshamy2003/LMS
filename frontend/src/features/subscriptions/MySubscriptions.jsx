import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { GraduationCap, RefreshCw } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { fmtMoney, fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Card, ProgressBar, Tag, fadeUp } from '../../components/ui'
import { fmtDay, monthsLabel, planPrice } from '../../lib/subscriptions'
import { Ltr, Notice, PendingButton } from '../_shared'
import { subscriptionStatus } from './status'

const ENDING_SOON_DAYS = 7

/** How much of the current period has passed, 0 to 100. */
function usedPercent(s) {
  const total = s.startsAt && s.endsAt ? new Date(s.endsAt) - new Date(s.startsAt) : 0
  return total ? Math.min(100, Math.max(0, ((Date.now() - new Date(s.startsAt)) / total) * 100)) : 0
}

/**
 * The student's subscriptions with every teacher they have: the day each started, the day it ends, days left. Renewing
 * (or paying a waiting one) happens in «مدفوعاتي», in that teacher's space.
 */
export default function MySubscriptions() {
  const { switchTeacher } = useAuth()
  const navigate = useNavigate()
  const { data: rows } = useResource('/me/subscriptions')
  const [busyPlan, setBusyPlan] = useState(null)

  const open = useAction(async (s, target) => {
    setBusyPlan(s.planId)
    try { await switchTeacher(s.seatUserId, target) } catch (err) { setBusyPlan(null); throw err }
  })
  const pay = (s) => {
    const target = `/app/my-payments?plan=${s.planId}`
    if (s.current || !s.seatUserId) navigate(target)
    else open.run(s, target)
  }

  if (!rows || rows.length === 0) return null
  return (
    <motion.section variants={fadeUp} className="space-y-4">
      <h3 className="section-title">اشتراكاتي</h3>
      <Notice tone="danger">{open.error}</Notice>
      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((s) => (
          <SubscriptionCard key={s.planId} subscription={s} busy={busyPlan === s.planId} onPay={() => pay(s)}
            onOpenCourses={!s.current && s.seatUserId ? () => switchTeacher(s.seatUserId, '/app/courses') : null} />
        ))}
      </div>
    </motion.section>
  )
}

function SubscriptionCard({ subscription: s, busy, onPay, onOpenCourses }) {
  const status = subscriptionStatus(s.status)
  const endingSoon = s.daysLeft <= ENDING_SOON_DAYS
  const price = planPrice({ finalPrice: s.price, months: s.months })
  return (
    <Card as="article" mark ink="mint" padding="p-4 sm:p-5">
      <div className="flex items-center gap-3">
        {s.teacherPhoto
          ? <img src={s.teacherPhoto} alt="" width="44" height="44" loading="lazy" decoding="async" className="h-11 w-11 rounded-xl bg-brand-50 object-cover object-top" />
          : <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><GraduationCap size={20} aria-hidden="true" /></span>}
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-ink-900">{s.year}{s.subject ? ` — ${s.subject}` : ''}</p>
          <p className="text-xs text-ink-600">{s.teacher}</p>
        </div>
        <Tag tone={status.tone} className="shrink-0">{status.label}</Tag>
      </div>

      {s.startsAt && (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-xs text-ink-600">اشتركت يوم</dt><dd className="mt-0.5 font-semibold text-ink-900">{fmtDay(s.startsAt)}</dd></div>
          <div><dt className="text-xs text-ink-600">{s.status === 'ACTIVE' ? 'بيخلص يوم' : 'خلص يوم'}</dt><dd className="mt-0.5 font-semibold text-ink-900">{fmtDay(s.endsAt)}</dd></div>
        </dl>
      )}
      {s.status === 'ACTIVE' && (
        <div className="mt-3">
          <ProgressBar value={usedPercent(s)} color={endingSoon ? 'bg-amber-500' : 'bg-emerald-500'} label="اللي فات من مدة الاشتراك" />
          <p className={`mt-1.5 text-xs font-semibold ${endingSoon ? 'text-amber-800' : 'text-emerald-800'}`}>باقي {fmtNum(Number(s.daysLeft))} يوم</p>
        </div>
      )}
      {s.status === 'PENDING' && <p className="mt-3 text-xs leading-relaxed text-amber-800">مستني الدفع ({price}). ادفعه من «مدفوعاتي».</p>}
      {s.renewalPending && <p className="mt-3 text-xs leading-relaxed text-amber-800">التجديد مستني الدفع ({price}). ادفعه من «مدفوعاتي».</p>}

      {s.rejection && <p className="mt-3 text-xs leading-relaxed text-rose-700">طلبك الأخير اترفض: {s.rejection}</p>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-600">
          {s.price != null && <><Ltr>{fmtMoney(s.price)}</Ltr>{' '}</>}لمدة {monthsLabel(s.months)}
        </p>
        <div className="flex flex-wrap gap-2">
          {onOpenCourses && <button type="button" onClick={onOpenCourses} className="btn-ghost">افتح كورساته</button>}
          <PendingButton type="button" pending={busy} icon={RefreshCw} onClick={onPay} className="btn-soft">
            {s.status === 'PENDING' || s.renewalPending ? 'ادفع' : 'جدّد'}
          </PendingButton>
        </div>
      </div>

      {s.periods.length > 1 && (
        <details className="mt-3 text-xs text-ink-600">
          <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold">كل الفترات ({fmtNum(s.periods.length)})</summary>
          <ul className="space-y-1">
            {s.periods.map((p) => (
              <li key={p.id}>من {fmtDay(p.startsAt)} لحد {fmtDay(p.endsAt)}{p.price != null && <> · <Ltr>{fmtMoney(p.price)}</Ltr></>}</li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  )
}
