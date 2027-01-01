import { useState } from 'react'
import { History } from 'lucide-react'
import { UNAVAILABLE } from '../applications'
import { PAYOUT_TABS, payoutState, payoutsInTab, paymentMethod, periodLabel } from '../billing'
import { SectionCard, StatusChip, Unavailable } from './ApplicationPrimitives'
import { DateOrUnavailable, Money } from './PlatformInvoicesTable'

/**
 * The owner's manual payouts (design 17): number, period, amount, method, transfer reference and date, and the
 * reconciliation state. `payouts` is the server's list (null = unavailable, [] = none yet); the tabs only filter it.
 * Payouts are recorded and reconciled by Droos on the server; nothing here records or confirms one.
 */
export default function PayoutHistory({ payouts = null }) {
  const [tab, setTab] = useState('all')
  const rows = payoutsInTab(payouts, tab)
  return (
    <SectionCard icon={History} title="سجل التسويات (تحويلات يدوية)"
      aside={(
        <div className="flex flex-wrap gap-2" role="group" aria-label="تصفية التسويات">
          {PAYOUT_TABS.map((t) => (
            <button key={t.key} type="button" disabled={payouts == null} aria-pressed={tab === t.key} onClick={() => setTab(t.key)}
              className={`inline-flex min-h-[36px] items-center rounded-full border px-3.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${tab === t.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 bg-white text-ink-700 hover:border-ink-400 hover:bg-ink-50'}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}>
      {rows == null ? (
        <p className="rounded-xl bg-ink-50 p-4 text-center text-sm text-ink-600">سجل التسويات {UNAVAILABLE} حالياً.</p>
      ) : rows.length === 0 ? (
        <p className="rounded-xl bg-ink-50 p-4 text-center text-sm text-ink-600">{payouts.length === 0 ? 'لا توجد تسويات بعد.' : 'لا توجد تسويات في هذا التصنيف.'}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <caption className="sr-only">سجل التسويات</caption>
            <thead>
              <tr>
                {['رقم التسوية', 'الفترة', 'المبلغ', 'طريقة التحويل', 'مرجع التحويل', 'تاريخ التحويل', 'الحالة'].map((h) => <th key={h} scope="col" className="whitespace-nowrap border-b border-ink-200 bg-ink-50 px-4 py-2.5 text-start text-xs font-semibold text-ink-600">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {rows.map((p) => {
                const s = payoutState(p.status)
                return (
                  <tr key={p.id} className="text-ink-700 transition-colors hover:bg-brand-50/40">
                    <td className="px-4 py-3 font-mono" dir="ltr">{p.number || `#${p.id}`}</td>
                    <td className="px-4 py-3">{periodLabel(p.period) || <Unavailable />}{p.partial && <span className="text-xs text-ink-500"> (جزئي)</span>}</td>
                    <td className="px-4 py-3 font-bold text-ink-900"><Money value={p.amount} /></td>
                    <td className="px-4 py-3">{paymentMethod(p.method)?.label || (p.status === 'REQUESTED' ? <span className="text-ink-500">لسه</span> : <Unavailable />)}</td>
                    <td className="px-4 py-3 font-mono text-xs" dir="ltr">{p.reference || <span className="font-sans text-ink-500">{p.status === 'REQUESTED' ? 'لسه' : 'مفيش'}</span>}</td>
                    <td className="px-4 py-3">{p.transferredAt ? <DateOrUnavailable iso={p.transferredAt} /> : <span className="text-ink-500">{p.status === 'REQUESTED' ? 'لسه' : 'مفيش'}</span>}</td>
                    <td className="px-4 py-3">{s ? <StatusChip tone={s.tone}>{s.label}</StatusChip> : <Unavailable />}{['CANCELLED', 'DISPUTED'].includes(p.status) && p.note && <span className="mt-1 block text-xs text-ink-600">{p.note}</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-500">الإدارة بتسجّل التحويل اليدوي وتطابقه مع كشف الحساب، وبعدها تتحوّل الحالة إلى «تمت المطابقة». لا تُعرض أرقام حسابات بنكية هنا.</p>
    </SectionCard>
  )
}
