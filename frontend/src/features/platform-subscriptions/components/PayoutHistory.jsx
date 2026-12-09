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
        <div className="flex gap-1.5" role="group" aria-label="تصفية التسويات">
          {PAYOUT_TABS.map((t) => (
            <button key={t.key} type="button" disabled={payouts == null} aria-pressed={tab === t.key} onClick={() => setTab(t.key)}
              className={`chip border disabled:cursor-not-allowed disabled:opacity-50 ${tab === t.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-200 bg-white text-ink-600'}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}>
      {rows == null ? (
        <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">سجل التسويات {UNAVAILABLE} حالياً، ويظهر بعد ربط الواجهة الخلفية.</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl bg-ink-50 p-4 text-center text-sm text-ink-500">{payouts.length === 0 ? 'لا توجد تسويات بعد.' : 'لا توجد تسويات في هذا التصنيف.'}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <caption className="sr-only">سجل التسويات</caption>
            <thead>
              <tr className="bg-ink-50 text-xs text-ink-500">
                {['رقم التسوية', 'الفترة', 'المبلغ', 'طريقة التحويل', 'مرجع التحويل', 'تاريخ التحويل', 'الحالة'].map((h) => <th key={h} scope="col" className="px-4 py-3 text-right font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const s = payoutState(p.status)
                return (
                  <tr key={p.id} className="border-t border-ink-100 text-ink-700">
                    <td className="px-4 py-3 font-mono" dir="ltr">{p.number || `#${p.id}`}</td>
                    <td className="px-4 py-3">{periodLabel(p.period) || <Unavailable />}{p.partial && <span className="text-xs text-ink-400"> (جزئي)</span>}</td>
                    <td className="px-4 py-3 font-bold"><Money value={p.amount} /></td>
                    <td className="px-4 py-3">{paymentMethod(p.method)?.label || <Unavailable />}</td>
                    <td className="px-4 py-3 font-mono text-xs" dir="ltr">{p.reference || <Unavailable />}</td>
                    <td className="px-4 py-3"><DateOrUnavailable iso={p.transferredAt} /></td>
                    <td className="px-4 py-3">{s ? <StatusChip tone={s.tone}>{s.label}</StatusChip> : <Unavailable />}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-400">الإدارة بتسجّل التحويل اليدوي وتطابقه مع كشف الحساب، وبعدها تتحوّل الحالة إلى «تمت المطابقة». لا تُعرض أرقام حسابات بنكية هنا.</p>
    </SectionCard>
  )
}
