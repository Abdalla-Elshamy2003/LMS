import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { EmptyState, ErrorState, Skeleton, Tag } from '../../components/ui'
import PaymentIcon, { METHOD_META } from '../../components/payments/PaymentIcon'
import { fmtDay, monthsLabel } from '../../lib/subscriptions'
import { Ltr } from '../_shared'
import InvoiceSummary from './InvoiceSummary'
import { Choice, Step } from './PaymentChoice'
import { feeLabel, feeOn, money } from './invoices'

/** The label on a plan the student already has something on. */
function PlanState({ plan }) {
  if (plan.state === 'ACTIVE') return <Tag tone="success" className="shrink-0">شغال لحد {fmtDay(plan.endsAt)}</Tag>
  if (plan.state === 'PENDING') return <Tag tone="warning" className="shrink-0">مستني الدفع</Tag>
  if (plan.state === 'NONE' && plan.forYear) return <Tag tone="brand" className="shrink-0">سنتك</Tag>
  return null
}

/**
 * A new payment in three choices: which subscription (the teacher's year + subject), how long (the lengths the teacher
 * priced), and how to pay. The price comes from the teacher and can't be typed; the method's fee is added on top.
 * Making the invoice opens it — with a Fawry code, or the number to transfer to.
 */
export default function NewPayment({ planId, onCancel }) {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useResource('/me/payment-options', { deps: [planId] })
  const [plan, setPlan] = useState(null), [months, setMonths] = useState(null), [method, setMethod] = useState(null)

  // Once the options arrive: preselect the plan asked for (or the only one) and the only way to pay.
  useEffect(() => {
    if (!data) return
    const chosen = data.plans.find((p) => String(p.planId) === String(planId)) || (data.plans.length === 1 ? data.plans[0] : null)
    if (chosen) { setPlan(chosen); setMonths(chosen.options[0]?.months ?? null) }
    if (data.methods.length === 1) setMethod(data.methods[0])
  }, [data, planId])

  const option = plan?.options.find((o) => o.months === months)
  const fee = option && method ? feeOn(option.price, method.feePercent) : 0
  const total = option ? Number(option.price) + fee : 0
  const monthly = plan?.options[0] && plan.options[0].months === 1 ? Number(plan.options[0].price) : null
  const startsAfter = plan?.state === 'ACTIVE' && plan.endsAt ? plan.endsAt : null
  const endsAround = useMemo(() => {
    if (!option) return null
    const d = new Date(startsAfter || Date.now())
    d.setMonth(d.getMonth() + option.months)
    return d.toISOString()
  }, [option, startsAfter])

  const create = useAction(
    () => api.post('/me/invoices', { planId: plan.planId, months: option.months, method: method.code }),
    { onSuccess: (invoice) => navigate(`/app/my-payments/${invoice.id}`) },
  )

  if (!data) {
    return (
      <div className="card p-5">
        {error && !loading
          ? <ErrorState message={error} onRetry={reload} />
          : <div className="space-y-3" role="status" aria-label="جارٍ تحميل الاشتراكات المتاحة"><Skeleton className="h-5 w-40" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>}
      </div>
    )
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 px-5 py-4">
        <div>
          <h3 className="section-title">دفع اشتراك جديد</h3>
          <p className="mt-0.5 text-sm text-ink-600">بتدفع لـ<b className="text-ink-900">{data.teacher}</b>. السعر بيحدده المدرس.</p>
        </div>
        {onCancel && <button type="button" onClick={onCancel} className="btn-ghost btn-sm">إلغاء</button>}
      </div>

      {data.plans.length === 0 ? (
        <EmptyState topic="payments" compact title={`${data.teacher} لسه ما حددش أسعار اشتراك`} hint="تواصل معاه أو جرّب بعدين." />
      ) : data.methods.length === 0 ? (
        <EmptyState topic="payments" compact title="طرق الدفع مش متاحة دلوقتي" hint="جرّب كمان شوية أو كلّم الدعم." />
      ) : (
        <div className="space-y-6 p-5">
          <Step n="١" title="اختار الاشتراك">
            <div className="grid gap-3 sm:grid-cols-2">
              {data.plans.map((p) => (
                <Choice key={p.planId} active={plan?.planId === p.planId}
                  onClick={() => { setPlan(p); setMonths(p.options[0]?.months ?? null) }}>
                  <div className={`flex items-start justify-between gap-2 ${plan?.planId === p.planId ? 'pe-7' : ''}`}>
                    <p className="font-bold text-ink-900">{p.label}</p>
                    <PlanState plan={p} />
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-600">{fmtNum(p.courses.length)} كورس: {p.courses.join('، ')}</p>
                </Choice>
              ))}
            </div>
          </Step>

          {plan && (
            <Step n="٢" title="المدة">
              <div className="grid gap-3 sm:grid-cols-3">
                {plan.options.map((o) => {
                  const save = monthly && o.months > 1 ? monthly * o.months - Number(o.price) : 0
                  return (
                    <Choice key={o.months} active={months === o.months} onClick={() => setMonths(o.months)}>
                      <p className="text-sm font-semibold text-ink-600">{monthsLabel(o.months)}</p>
                      <p className="mt-1 font-display text-xl font-extrabold text-ink-900"><Ltr>{money(o.price)}</Ltr></p>
                      {o.months > 1 && <p className="mt-1 text-xs text-ink-600">يعني <Ltr>{money(Number(o.price) / o.months)}</Ltr> في الشهر</p>}
                      {save > 0 && <Tag tone="success" icon={Sparkles} className="mt-2">بتوفّر <Ltr>{money(save)}</Ltr></Tag>}
                    </Choice>
                  )
                })}
              </div>
            </Step>
          )}

          {plan && option && (
            <Step n="٣" title="طريقة الدفع">
              <div className="grid gap-3 sm:grid-cols-3">
                {data.methods.map((m) => (
                  <Choice key={m.code} active={method?.code === m.code} onClick={() => setMethod(m)}>
                    <div className="flex items-center gap-3">
                      <PaymentIcon code={m.code} size={40} />
                      <div className="min-w-0">
                        <p className="font-bold text-ink-900">{METHOD_META[m.code]?.label || m.name}</p>
                        <p className={`text-xs font-semibold ${Number(m.feePercent) > 0 ? 'text-amber-800' : 'text-emerald-800'}`}>{feeLabel(m.feePercent)}</p>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-600">
                      {m.gateway ? 'بياخد كود دفع وتدفع بيه في أي فرع فوري، والاشتراك يتفعّل لوحده.' : 'تحوّل على رقمنا وتبعت سكرين التحويل، والإدارة تأكده.'}
                    </p>
                  </Choice>
                ))}
              </div>
            </Step>
          )}

          {plan && option && method && (
            <InvoiceSummary plan={plan} option={option} method={method} fee={fee} total={total}
              startsAfter={startsAfter} endsAround={endsAround}
              pending={create.pending} error={create.error} onCreate={create.run} />
          )}
        </div>
      )}
    </section>
  )
}
