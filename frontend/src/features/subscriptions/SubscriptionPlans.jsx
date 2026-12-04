import { useEffect, useState } from 'react'
import { CalendarClock, Plus } from 'lucide-react'
import { useResource } from '../../hooks/useResource'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui'
import AddYearModal from './AddYearModal'
import PlanCodesModal from './PlanCodesModal'
import PlanRow from './PlanRow'
import SubscribersModal from './SubscribersModal'

const REFRESH_EVENT = 'manarah:subscriptions'

/**
 * The teacher's prices by school year and subject: what a student pays, the discount, and how many months it lasts.
 * One subscription opens every course of that year and subject — the ones listed here and any added later.
 */
export default function SubscriptionPlans() {
  const plans = useResource('/plans')
  const [subscribersOf, setSubscribersOf] = useState(null)
  const [codesOf, setCodesOf] = useState(null)
  const [adding, setAdding] = useState(false)
  const reload = plans.reload

  useEffect(() => {
    window.addEventListener(REFRESH_EVENT, reload)
    return () => window.removeEventListener(REFRESH_EVENT, reload)
  }, [reload])

  if (!plans.data) {
    return plans.loading
      ? <div className="grid gap-4 lg:grid-cols-2" role="status" aria-label="جارٍ تحميل أسعار الاشتراك">{[0, 1].map((i) => <Skeleton key={i} className="h-72 w-full" />)}</div>
      : <div className="card"><ErrorState message={plans.error} onRetry={reload} /></div>
  }
  const rows = plans.data

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm leading-relaxed text-ink-600">
          الطالب بيشترك في السنة والمادة مرة واحدة، ويتفتحله كل كورساتها، واللي هتنزّله بعدين كمان، للمدة اللي تحددها.
          لما المدة تخلص الكورسات بتتقفل لحد ما يجدّد.
        </p>
        <button type="button" onClick={() => setAdding(true)} className="btn-soft"><Plus size={16} aria-hidden="true" />سنة تانية</button>
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <EmptyState icon={CalendarClock} title="لسه مفيش سنين تتسعّر"
            hint="أول ما تضيف كورسات لسنة دراسية هتظهر هنا عشان تحط سعرها." />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map((p) => (
            <PlanRow key={p.id ?? `${p.year}|${p.subject}`} plan={p} onSaved={reload}
              onSubscribers={() => setSubscribersOf(p)} onCodes={() => setCodesOf(p)} />
          ))}
        </div>
      )}

      {subscribersOf && <SubscribersModal plan={subscribersOf} onClose={() => { setSubscribersOf(null); reload() }} />}
      {codesOf && <PlanCodesModal plan={codesOf} onClose={() => setCodesOf(null)} />}
      {adding && <AddYearModal existing={rows} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload() }} />}
    </div>
  )
}
