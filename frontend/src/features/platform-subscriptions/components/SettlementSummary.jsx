import { AlertTriangle, Building2, Hourglass, Percent, Send, Wallet, WalletCards } from 'lucide-react'
import { StatTile } from '../../../components/ui'
import { Notice, PendingButton } from '../../_shared'
import { REVENUE_SHARE, fmtPlanMoney } from '../plans'
import { UNAVAILABLE } from '../applications'
import { SectionCard } from './ApplicationPrimitives'

/**
 * The settlement headline figures and the owner's balance (paid / available / held). Every amount is the server's,
 * and none is shown as final unless breakdownCheck() found the summary complete and consistent: `check` null means
 * figures are missing ("غير متاح"), `check.consistent === false` means they disagree ("غير متسق"). The 30/70
 * percentages are labels only. `children` (the revenue-share breakdown) is laid out beside the balance card.
 * The balance is the owner's whole one, whatever period the figures above are for. `request` is the action that asks
 * Droos to transfer everything available; the server keeps one request open at a time.
 */
export default function SettlementSummary({ summary = null, check = null, request, hasOpenRequest = false, children }) {
  const trusted = check?.consistent === true
  const notTrusted = check ? 'غير متسق' : UNAVAILABLE
  const show = (n) => (trusted ? fmtPlanMoney(n) : null)
  const b = summary?.balance
  const tiles = [
    { label: 'صافي التحصيلات المؤهل', value: show(summary?.eligibleNet), icon: Wallet, tone: 'brand' },
    { label: `نصيبك (${REVENUE_SHARE.ownerPercent}%)`, value: show(summary?.ownerShare), icon: Percent, tone: 'success' },
    { label: `حصة دروس (${REVENUE_SHARE.platformPercent}%)`, value: show(summary?.platformShare), icon: Building2, tone: 'grape' },
    { label: 'الرصيد المستحق', hint: 'كل الفترات: متاح + محجوز', value: show(b?.outstanding), icon: WalletCards, tone: 'sun' },
  ]
  const parts = [
    { key: 'paid', label: 'مسلّم (تسويات مدفوعة)', bar: 'bg-emerald-500' },
    { key: 'available', label: 'متاح للسحب', bar: 'bg-brand-500' },
    { key: 'held', label: b?.requested > 0 ? 'محجوز (مدة الاسترجاع وطلبك المفتوح)' : `محجوز (أول ${summary?.holdDays ?? ''} يوم من البيع)`, bar: 'bg-amber-400' },
  ]
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <StatTile key={t.label} label={t.label} icon={t.icon} tone={t.tone} hint={t.hint}
            value={t.value ? <span dir="ltr">{t.value}</span> : <span className="text-ink-500">{notTrusted}</span>} />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
      {children}
      <SectionCard icon={WalletCards} title={<>حالة نصيبك {trusted && <bdi>({fmtPlanMoney(b.ownerShare)})</bdi>}</>}>
        {trusted ? (
          <>
            {b.ownerShare > 0 && (
              <div className="flex h-3 overflow-hidden rounded-full bg-ink-100" aria-hidden="true">
                {parts.map((p) => <div key={p.key} className={p.bar} style={{ width: `${Math.min(100, Math.max(0, (b[p.key] / b.ownerShare) * 100))}%` }} />)}
              </div>
            )}
            <ul className="mt-4 space-y-2 text-sm">
              {parts.map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-ink-700"><span className={`h-2.5 w-2.5 rounded-full ${p.bar}`} aria-hidden="true" /> {p.label}</span>
                  <b className="text-ink-900">{fmtPlanMoney(b[p.key])}</b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="flex items-start gap-2 rounded-xl bg-ink-50 p-4 text-sm text-ink-600">
            {check && <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />}
            {check ? 'أرقام الرصيد غير متسقة، فلا تُعرض كأرقام نهائية. راجع فريق دروس.' : `رصيد التسويات ${UNAVAILABLE} حالياً.`}
          </p>
        )}
        {trusted && (
          <div className="mt-4 space-y-3 border-t border-ink-200 pt-4">
            {hasOpenRequest ? <p className="flex items-start gap-2 text-sm text-ink-700"><Hourglass size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" /> طلبك عند فريق دروس. هيوصلك إشعار أول ما يتحوّل.</p>
              : b.available > 0 ? <PendingButton type="button" pending={request.pending} icon={Send} onClick={() => request.run()}>اطلب تحويل <bdi>{fmtPlanMoney(b.available)}</bdi></PendingButton>
                : <p className="text-sm text-ink-600">{b.available < 0 ? 'رصيدك بالسالب بسبب استرداد بعد التحويل، وهيتعوّض من مبيعاتك الجاية.' : 'مفيش رصيد متاح للتحويل دلوقتي.'}</p>}
            <Notice tone="danger">{request.error}</Notice>
          </div>
        )}
      </SectionCard>
      </div>
    </div>
  )
}
