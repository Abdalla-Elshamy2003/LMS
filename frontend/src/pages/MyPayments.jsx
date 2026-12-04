import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Receipt, ShieldCheck } from 'lucide-react'
import api from '../lib/api'
import { useAuth } from '../lib/auth'
import { apiErrorMessage } from '../lib/apiError'
import { EmptyState, PageHeader, SkeletonList } from '../components/ui'
import NewPayment from '../features/payments/NewPayment'
import { isOpen } from '../features/payments/invoices'
import InvoiceRow from '../features/reports/InvoiceRow'
import { EndingSoon, RunningSubscriptions } from '../features/reports/SubscriptionPanels'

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
  const [busy, setBusy] = useState(null)
  const [showNew, setShowNew] = useState(Boolean(planParam) || params.get('new') === '1')

  useEffect(() => {
    api.get('/me/invoices').then((r) => {
      setInvoices(r.data)
      if (r.data.length === 0) setShowNew(true)
    }).catch((e) => { setInvoices([]); setError(apiErrorMessage(e, 'تعذّر تحميل مدفوعاتك')) })
    api.get('/me/subscriptions').then((r) => setSubs(r.data)).catch(() => setSubs([]))
  }, [])
  useEffect(() => { if (planParam) setShowNew(true) }, [planParam])

  const renew = async (s) => {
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

  if (!invoices) return <SkeletonList rows={4} className="h-20" />
  const open = invoices.filter(isOpen)
  const history = invoices.filter((i) => !isOpen(i))
  const running = subs.filter((s) => s.status === 'ACTIVE')
  const ending = running.filter((s) => s.daysLeft <= 2 && !s.renewalPending)

  return (
    <div className="space-y-6">
      <PageHeader title="ادفع اشتراكك وتابع فواتيرك"
        description="فوري بكود دفع، أو فودافون كاش وإنستاباي. كل دفعة ليها فاتورة برقم، والاشتراك بيفتحلك كل كورسات السنة طول المدة اللي دفعتها."
        actions={!showNew && <button type="button" onClick={() => setShowNew(true)} className="btn-primary"><Plus size={18} aria-hidden="true" />دفع جديد</button>}>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-500"><ShieldCheck size={14} aria-hidden="true" />المبلغ بيحدده المدرس، ورسوم التحويل بتظهرلك قبل ما تدفع.</p>
      </PageHeader>

      {error && <p role="alert" className="rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700">{error}</p>}

      {ending.map((s) => <EndingSoon key={`end-${s.planId}`} sub={s} busy={busy === s.planId} onRenew={renew} />)}

      {showNew && <NewPayment planId={planParam} onCancel={invoices.length ? () => { setShowNew(false); if (planParam) setParams({}) } : null} />}

      <RunningSubscriptions subs={running} busyPlanId={busy} onRenew={renew} />

      {open.length > 0 && (
        <section>
          <h3 className="section-title mb-3">فواتير مستنية</h3>
          <div className="space-y-3">{open.map((i) => <InvoiceRow key={i.id} inv={i} />)}</div>
        </section>
      )}

      <section>
        <h3 className="section-title mb-3">سجل المدفوعات</h3>
        {history.length === 0 ? (
          <div className="card"><EmptyState icon={Receipt} title="لسه مفيش مدفوعات" hint="أول ما تدفع اشتراك هتلاقي فاتورته هنا." /></div>
        ) : <div className="space-y-3">{history.map((i) => <InvoiceRow key={i.id} inv={i} />)}</div>}
      </section>
    </div>
  )
}
