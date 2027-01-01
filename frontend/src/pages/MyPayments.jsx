import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, ShieldCheck } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { apiErrorMessage } from '../lib/apiError'
import { ErrorState, SkeletonList } from '../components/ui'
import NewPayment from '../features/payments/NewPayment'
import { isOpen } from '../features/payments/invoices'
import InvoiceTable from '../features/reports/InvoiceTable'
import { EndingSoon, RunningSubscriptions } from '../features/reports/SubscriptionPanels'
import PageHero from '../components/shell/PageHero'

/**
 * «مدفوعاتي»: the student's subscriptions and when each ends (with a warning two days before), a new payment, and every
 * invoice — open ones first, so a Fawry code or a pending transfer is never lost.
 */
export default function MyPayments() {
  const { switchTeacher } = useAuth()
  const [params, setParams] = useSearchParams()
  const planParam = params.get('plan')
  const [invoices, setInvoices] = useState(null)
  const [subs, setSubs] = useState([])
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [subsFailed, setSubsFailed] = useState(false)
  const [busy, setBusy] = useState(null)
  const [showNew, setShowNew] = useState(Boolean(planParam) || params.get('new') === '1')

  // A failed load says so and offers a retry; it never reads as "no payments yet".
  const loadInvoices = () => {
    setLoadError('')
    return api.get('/me/invoices').then((r) => {
      setInvoices(r.data)
      if (r.data.length === 0) setShowNew(true)
    }).catch((e) => setLoadError(apiErrorMessage(e, 'تعذّر تحميل مدفوعاتك')))
  }
  const loadSubs = () => api.get('/me/subscriptions').then((r) => { setSubs(r.data); setSubsFailed(false) }).catch(() => setSubsFailed(true))
  useEffect(() => {
    loadInvoices()
    loadSubs()
  }, [])
  useEffect(() => { if (planParam) setShowNew(true) }, [planParam])

  const renew = async (s) => {
    setError('')
    if (s.current || !s.seatUserId) {
      setParams({ plan: String(s.planId) })
      setShowNew(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setBusy(s.planId)
    try { await switchTeacher(s.seatUserId, `/app/my-payments?plan=${s.planId}`) }
    catch (e) { setError(apiErrorMessage(e, 'تعذّر فتح حساب المدرس')); setBusy(null) }
  }

  if (loadError && !invoices) return <div className="space-y-6"><PageHero title="ادفع اشتراكك وتابع فواتيرك" /><div className="card"><ErrorState message={loadError} onRetry={loadInvoices} /></div></div>

  const hero = (
    <PageHero title="ادفع اشتراكك وتابع فواتيرك"
      description="فوري بكود دفع، أو فودافون كاش وإنستاباي. كل دفعة ليها فاتورة برقم، والاشتراك بيفتحلك كل كورسات السنة طول المدة اللي دفعتها."
      actions={invoices && !showNew && <button type="button" onClick={() => setShowNew(true)} className="btn-primary"><Plus size={18} aria-hidden="true" />دفع جديد</button>}>
      <p className="flex items-center gap-1.5 text-xs text-brand-100"><ShieldCheck size={14} aria-hidden="true" />المبلغ بيحدده المدرس، ورسوم التحويل بتظهرلك قبل ما تدفع.</p>
    </PageHero>
  )
  if (!invoices) return <div className="space-y-6">{hero}<SkeletonList rows={4} className="h-20" /></div>
  const open = invoices.filter(isOpen)
  const history = invoices.filter((i) => !isOpen(i))
  const running = subs.filter((s) => s.status === 'ACTIVE')
  const ending = running.filter((s) => s.daysLeft <= 2 && !s.renewalPending)

  return (
    <div className="space-y-6">
      {hero}

      {error && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700">{error}</p>}

      {ending.map((s) => <EndingSoon key={`end-${s.planId}`} sub={s} busy={busy === s.planId} onRenew={renew} />)}

      {showNew && <NewPayment planId={planParam} onCancel={invoices.length ? () => { setShowNew(false); if (planParam) setParams({}) } : null} />}

      {subsFailed && <div className="card"><ErrorState message="اشتراكاتك الشغّالة ماحمّلتش." onRetry={loadSubs} /></div>}
      <RunningSubscriptions subs={running} busyPlanId={busy} onRenew={renew} />

      {open.length > 0 && (
        <section>
          <h2 className="section-title mb-3">فواتير مستنية</h2>
          <InvoiceTable caption="فواتير مستنية" invoices={open} />
        </section>
      )}

      <section>
        <h2 className="section-title mb-3">سجل المدفوعات</h2>
        <InvoiceTable caption="سجل المدفوعات" invoices={history}
          empty={{ title: 'لسه مفيش مدفوعات', hint: 'أول ما تدفع اشتراك هتلاقي فاتورته هنا.' }} />
      </section>
    </div>
  )
}
