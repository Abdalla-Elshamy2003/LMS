import { AlertTriangle, ArrowDownUp, Receipt } from 'lucide-react'
import { REVENUE_SHARE, fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'
import { BREAKDOWN_ISSUES, lineKind } from '../billing'
import { SectionCard, Unavailable } from './ApplicationPrimitives'
import { DateOrUnavailable, Money } from './PlatformInvoicesTable'

/** A deduction the server reports as a positive amount, shown with a minus sign (none for zero). */
function Deduction({ value }) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return <Unavailable />
  return value === 0 ? <span dir="ltr">{fmtPlanMoney(0)}</span> : <span dir="ltr" className="text-rose-600">−{fmtPlanMoney(value)}</span>
}

/**
 * From collections to the owner's share (design 17): gross − payment fees − taxes − refunds/adjustments = eligible
 * net, then Droos 30% and the owner's 70%. The deduction lines are the server's own figures; the net and the shares
 * are shown only when breakdownCheck() confirms the summary is complete and consistent, otherwise a warning says
 * why. Below it, the refunds and adjustments that reduced this period (`lines` without SALE).
 */
export default function RevenueShareBreakdown({ summary = null, check = null, lines = null }) {
  const trusted = check?.consistent === true
  const Total = ({ value }) => (trusted ? <Money value={value} /> : <span className="font-semibold text-ink-400">{check ? 'غير متسق' : UNAVAILABLE}</span>)
  const adjustments = Array.isArray(lines) ? lines.filter((l) => l.kind !== 'SALE') : null
  const salesCount = summary?.eligibleSalesCount
  const rows = [
    { label: <>إجمالي تحصيلات الطلاب {typeof salesCount === 'number' && <span className="text-xs text-ink-400">({salesCount} عملية بيع مؤكدة)</span>}</>, value: <Money value={summary?.grossCollections} /> },
    { label: '− رسوم وسائل الدفع', value: <Deduction value={summary?.paymentFees} /> },
    { label: '− الضرائب المطبّقة', value: <Deduction value={summary?.taxes} /> },
    { label: '− الاستردادات والتسويات', value: <Deduction value={summary?.refundsAndAdjustments} /> },
    { label: '= الصافي المؤهل', value: <Total value={summary?.eligibleNet} />, strong: true },
    { label: `حصة دروس ${REVENUE_SHARE.platformPercent}%`, value: <Total value={summary?.platformShare} /> },
    { label: `نصيبك ${REVENUE_SHARE.ownerPercent}%`, value: <Total value={summary?.ownerShare} />, strong: true },
  ]
  return (
    <SectionCard icon={ArrowDownUp} title="من التحصيل إلى نصيبك">
      {check && !check.consistent && (
        <div role="alert" className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="flex items-center gap-2 font-extrabold"><AlertTriangle size={14} aria-hidden="true" /> أرقام التسوية غير متسقة — لا تُعرض الإجماليات كأرقام نهائية</p>
          <ul className="mt-1 list-inside list-disc">{check.issues.map((i) => <li key={i}>{BREAKDOWN_ISSUES[i]}</li>)}</ul>
        </div>
      )}
      <dl className="divide-y divide-ink-100 text-sm">
        {rows.map((r, i) => (
          <div key={i} className={`flex items-center justify-between gap-3 py-2.5 ${r.strong ? 'font-extrabold text-ink-800' : 'text-ink-600'}`}>
            <dt>{r.label}</dt><dd className="font-bold">{r.value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-ink-400">النسب {REVENUE_SHARE.ownerPercent}/{REVENUE_SHARE.platformPercent} للتوضيح فقط؛ المبالغ يحسبها الخادم من الصافي المؤهل بعد رسوم الدفع والضرائب.</p>

      <div className="mt-5 border-t border-ink-100 pt-4">
        <h4 className="flex items-center gap-2 text-sm font-extrabold text-ink-800"><Receipt size={16} className="text-brand-600" aria-hidden="true" /> الاستردادات والتسويات</h4>
        {adjustments == null ? (
          <p className="mt-2 text-sm text-ink-500">قائمة الاستردادات والتسويات {UNAVAILABLE}.</p>
        ) : adjustments.length === 0 ? (
          <p className="mt-2 text-sm text-ink-500">لا توجد استردادات أو تسويات في هذه الفترة.</p>
        ) : (
          <ul className="mt-2 divide-y divide-ink-100 text-sm">
            {adjustments.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><b className="text-ink-800">{lineKind(l.kind)?.label || UNAVAILABLE}</b> <span className="text-xs text-ink-400"><DateOrUnavailable iso={l.occurredAt} />{l.description ? ` · ${l.description}` : ''}</span></span>
                <Deduction value={l.amount} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionCard>
  )
}
