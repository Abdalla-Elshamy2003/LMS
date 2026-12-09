import { AlertTriangle, Building2, Lock, Percent, Send, Wallet, WalletCards } from 'lucide-react'
import { REVENUE_SHARE, fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'
import { BILLING_CAPABILITIES } from '../billing'
import { SectionCard } from './ApplicationPrimitives'

/**
 * The settlement headline figures and the owner's balance (paid / available / held). Every amount is the server's,
 * and none is shown as final unless breakdownCheck() found the summary complete and consistent: `check` null means
 * figures are missing ("غير متاح"), `check.consistent === false` means they disagree ("غير متسق"). The 30/70
 * percentages are labels only. `children` (the revenue-share breakdown) is laid out beside the balance card.
 * "طلب تسوية" stays disabled until the settlement endpoint exists.
 */
export default function SettlementSummary({ summary = null, check = null, children }) {
  const trusted = check?.consistent === true
  const notTrusted = check ? 'غير متسق' : UNAVAILABLE
  const show = (n) => (trusted ? fmtPlanMoney(n) : null)
  const b = summary?.balance
  const tiles = [
    { label: 'صافي التحصيلات المؤهل', value: show(summary?.eligibleNet), icon: Wallet, tint: 'bg-brand-50 text-brand-600' },
    { label: `نصيبك (${REVENUE_SHARE.ownerPercent}%)`, value: show(summary?.ownerShare), icon: Percent, tint: 'bg-emerald-50 text-emerald-600' },
    { label: `حصة دروس (${REVENUE_SHARE.platformPercent}%)`, value: show(summary?.platformShare), icon: Building2, tint: 'bg-ink-50 text-ink-600' },
    { label: 'الرصيد المستحق', hint: 'متاح + محجوز', value: show(b?.outstanding), icon: WalletCards, tint: 'bg-amber-50 text-amber-600' },
  ]
  const parts = [
    { key: 'paid', label: 'مسلّم (تسويات مدفوعة)', bar: 'bg-emerald-500' },
    { key: 'available', label: 'متاح للسحب', bar: 'bg-sky-500' },
    { key: 'held', label: 'محجوز (فترة استرداد)', bar: 'bg-amber-400' },
  ]
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="card p-5">
            <span className={`grid h-11 w-11 place-items-center rounded-2xl ${t.tint}`}><t.icon size={20} aria-hidden="true" /></span>
            <p className={`mt-3 text-2xl font-black ${t.value ? 'text-ink-800' : 'text-ink-400'}`} dir={t.value ? 'ltr' : undefined}>{t.value || notTrusted}</p>
            <p className="text-sm font-bold text-ink-600">{t.label}</p>
            {t.hint && <p className="text-xs text-ink-400">{t.hint}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
      {children}
      <SectionCard icon={WalletCards} title={<>حالة نصيبك {trusted && <span dir="ltr">({fmtPlanMoney(summary.ownerShare)})</span>}</>}>
        {trusted ? (
          <>
            {summary.ownerShare > 0 && (
              <div className="flex h-3 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                {parts.map((p) => <div key={p.key} className={p.bar} style={{ width: `${(b[p.key] / summary.ownerShare) * 100}%` }} />)}
              </div>
            )}
            <ul className="mt-4 space-y-2 text-sm">
              {parts.map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-ink-600"><span className={`h-2.5 w-2.5 rounded-full ${p.bar}`} aria-hidden="true" /> {p.label}</span>
                  <b dir="ltr" className="text-ink-800">{fmtPlanMoney(b[p.key])}</b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="flex items-start gap-2 rounded-2xl bg-ink-50 p-4 text-sm text-ink-500">
            {check && <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />}
            {check ? 'أرقام الرصيد غير متسقة، فلا تُعرض كأرقام نهائية. راجع فريق دروس.' : `رصيد التسويات ${UNAVAILABLE} حالياً، ويظهر بعد ربط الواجهة الخلفية.`}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
          <span className="flex items-center gap-1 text-xs text-ink-400"><Lock size={12} aria-hidden="true" /> طلب التسوية {BILLING_CAPABILITIES.reason}</span>
          <button type="button" disabled={!BILLING_CAPABILITIES.canRequestSettlement} aria-disabled={!BILLING_CAPABILITIES.canRequestSettlement} title={BILLING_CAPABILITIES.reason}
            className="btn-primary disabled:cursor-not-allowed disabled:opacity-50">
            <Send size={16} aria-hidden="true" /> طلب تسوية {trusted && <span dir="ltr">{fmtPlanMoney(b.available)}</span>}
          </button>
        </div>
      </SectionCard>
      </div>
    </div>
  )
}
