import { Check, Copy } from 'lucide-react'
import PaymentIcon from '../../components/payments/PaymentIcon'
import { useCopy } from './checkoutHooks'

const WALLETS = [
  { key: 'instapayNumber', code: 'INSTAPAY', label: 'إنستاباي' },
  { key: 'vodafoneCashNumber', code: 'VODAFONE_CASH', label: 'فودافون كاش' },
]

/** True when at least one transfer number is set. */
export const hasTransferNumbers = (payment) => WALLETS.some((w) => payment?.[w.key])

/**
 * Where to send the money: each wallet number as a large tap-to-copy row, then what happens after the transfer.
 * `children` is the "after you transfer" instruction; `note` is the payee's own free-text note.
 */
export default function TransferNumbers({ title, payment, note, children }) {
  const { copied, copy } = useCopy()
  return (
    <section aria-labelledby="transfer-title" className="card p-5 sm:p-6">
      <h2 id="transfer-title" className="text-lg font-bold text-ink-900">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {WALLETS.filter((w) => payment[w.key]).map((w) => (
          <li key={w.key}>
            <button type="button" onClick={() => copy(payment[w.key], w.key)} aria-label={`انسخ رقم ${w.label}`}
              className="flex min-h-[60px] w-full items-center gap-3 rounded-xl border border-ink-200 bg-white p-3 text-start transition hover:border-brand-400 hover:bg-brand-50">
              <PaymentIcon code={w.code} size={36} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-ink-600">{w.label}</span>
                <bdi dir="ltr" className="block truncate font-mono text-base font-semibold text-ink-900">{payment[w.key]}</bdi>
              </span>
              <span className={`inline-flex shrink-0 items-center gap-1 text-xs font-semibold ${copied === w.key ? 'text-emerald-700' : 'text-brand-700'}`} aria-live="polite">
                {copied === w.key ? <><Check size={15} aria-hidden="true" /> تم النسخ</> : <><Copy size={15} aria-hidden="true" /> نسخ</>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {note && <p className="mt-3 text-sm leading-relaxed text-ink-600">{note}</p>}
      <p className="mt-4 rounded-xl bg-amber-50 p-3.5 text-sm leading-relaxed text-amber-900">{children}</p>
    </section>
  )
}
