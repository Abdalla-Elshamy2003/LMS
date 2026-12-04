import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeftRight } from 'lucide-react'
import api from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { Spinner } from '../../../components/ui'
import PaymentIcon, { METHOD_META } from '../../../components/payments/PaymentIcon'
import { feeLabel, feeOn, money } from '../../payments/invoices'
import { usePlatformMethods } from '../../payments/usePlatformMethods'

/**
 * Changing your mind about how to pay: the other ways with their own total, and picking one makes a new invoice for the
 * same subscription and length — the server cancels this one. Not offered once a receipt is under review.
 */
export default function ChangeMethod({ inv, label }) {
  const navigate = useNavigate()
  const methods = usePlatformMethods()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const others = (methods || []).filter((m) => m.code !== inv.method)
  if (methods && others.length === 0) return null

  const pick = async (m) => {
    setBusy(m.code); setError('')
    try {
      const { data } = await api.post('/me/invoices', { planId: inv.planId, months: inv.months, method: m.code })
      setOpen(false)
      navigate(`/app/my-payments/${data.id}`, { replace: true })
    } catch (e) { setError(apiErrorMessage(e, 'تعذّر تغيير طريقة الدفع')) } finally { setBusy('') }
  }

  return (
    <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-ink-700">
          <PaymentIcon code={inv.method} size={26} /> بتدفع بـ<b>{label}</b>
        </p>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn-ghost bg-white">
          <ArrowLeftRight size={16} aria-hidden="true" />{open ? 'خليها زي ما هي' : 'غيّر طريقة الدفع'}
        </button>
      </div>
      {open && (
        <div className="mt-4 space-y-3">
          {!methods ? <Spinner className="h-5 w-5" /> : (
            <div className="grid gap-3 sm:grid-cols-2">
              {others.map((m) => {
                const total = Number(inv.baseAmount) + feeOn(inv.baseAmount, m.feePercent)
                return (
                  <button key={m.code} type="button" disabled={!!busy} onClick={() => pick(m)}
                    className="flex items-center gap-3 rounded-2xl border-2 border-ink-200 bg-white p-3.5 text-start transition hover:border-brand-400 disabled:opacity-60">
                    <PaymentIcon code={m.code} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold text-ink-800">{METHOD_META[m.code]?.label || m.name}</span>
                      <span className={`block text-[11px] font-bold ${Number(m.feePercent) > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{feeLabel(m.feePercent)}</span>
                    </span>
                    <span className="text-end">
                      {busy === m.code ? <Spinner className="h-4 w-4" />
                        : <><span className="block text-[11px] text-ink-500">الإجمالي</span><b className="text-ink-900">{money(total)}</b></>}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
          <p className="text-[11px] leading-5 text-ink-600">هتتعمل فاتورة جديدة بنفس الاشتراك والمدة، والفاتورة دي هتتلغي لوحدها.</p>
          {error && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">{error}</p>}
        </div>
      )}
    </div>
  )
}
