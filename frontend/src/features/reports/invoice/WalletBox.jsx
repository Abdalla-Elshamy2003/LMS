import { useState } from 'react'
import { ArrowLeft, CheckCircle2, Clock, Copy, ImagePlus, MessageCircle, Send } from 'lucide-react'
import api from '../../../lib/api'
import { apiErrorMessage } from '../../../lib/apiError'
import { Field, Spinner } from '../../../components/ui'
import PaymentIcon, { METHOD_META } from '../../../components/payments/PaymentIcon'
import { money, plainAmount, whatsappLink } from '../../payments/invoices'
import { useCopy } from './useCopy'

const MAX_RECEIPT_BYTES = 3 * 1024 * 1024

/** A wallet invoice: the number and exact amount to transfer, then the receipt by WhatsApp or uploaded here. */
export default function WalletBox({ inv, label, onSent }) {
  const [copied, copy] = useCopy()
  const [reference, setReference] = useState('')
  const [sender, setSender] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const wa = whatsappLink(inv.whatsapp, inv)
  const meta = METHOD_META[inv.method] || {}
  const reviewing = inv.status === 'AWAITING_REVIEW'

  const submit = async (e) => {
    e.preventDefault()
    if (!reference.trim() && !file) return setError('اكتب رقم العملية أو ارفع سكرين التحويل')
    if (file && file.size > MAX_RECEIPT_BYTES) return setError('الصورة لازم تكون أصغر من ٣ ميجا')
    setBusy(true); setError('')
    try {
      const form = new FormData()
      form.append('reference', reference.trim())
      form.append('sender', sender.trim())
      if (file) form.append('receipt', file)
      const { data } = await api.post(`/me/invoices/${inv.id}/receipt`, form)
      setReference(''); setSender(''); setFile(null)
      onSent(data)
    } catch (err) { setError(apiErrorMessage(err, 'تعذّر إرسال الإيصال')) } finally { setBusy(false) }
  }

  return (
    <div className="space-y-5">
      {inv.status === 'UNPAID' && inv.note && (
        <p role="alert" className="rounded-2xl bg-rose-50 p-3.5 text-xs font-bold leading-6 text-rose-700">الإيصال اللي فات ما اتأكدش: {inv.note} — ابعته تاني.</p>
      )}
      {reviewing && (
        <p className="flex items-start gap-2 rounded-2xl bg-brand-50 p-3.5 text-xs font-bold leading-6 text-brand-800">
          <Clock size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> الإيصال وصل والإدارة بتراجعه. أول ما يتأكد اشتراكك هيبدأ ويوصلك إشعار.
        </p>
      )}

      <div>
        <p className="text-sm font-extrabold text-ink-800">١. حوّل <span className="text-brand-700">{money(inv.total)}</span> بـ{label} على:</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr,auto]">
          <button type="button" aria-label={`انسخ الرقم ${inv.account}`} onClick={() => copy(inv.account, 'acc')} className="flex items-center justify-between gap-3 rounded-2xl border border-ink-200 bg-ink-50 p-4 text-start transition hover:border-brand-300">
            <span className="flex min-w-0 items-center gap-3">
              <PaymentIcon code={inv.method} size={38} />
              <span className="min-w-0">
                <span className="block text-[11px] font-bold text-ink-500">{meta.account || 'الرقم'}</span>
                <span dir="ltr" className="block break-all font-mono text-xl font-black tracking-wider text-ink-900">{inv.account}</span>
                {inv.accountName && <span className="block text-[11px] text-ink-600">باسم {inv.accountName}</span>}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-xs font-bold text-brand-700 print:hidden" aria-live="polite"><Copy size={14} aria-hidden="true" />{copied === 'acc' ? 'اتنسخ' : 'نسخ'}</span>
          </button>
          <button type="button" aria-label={`انسخ المبلغ ${plainAmount(inv.total)}`} onClick={() => copy(plainAmount(inv.total), 'amt')} className="rounded-2xl border border-ink-200 bg-white p-4 text-center transition hover:border-brand-300">
            <span className="block text-[11px] font-bold text-ink-500">المبلغ بالظبط</span>
            <span dir="ltr" className="block font-mono text-xl font-black text-ink-900">{plainAmount(inv.total)}</span>
            <span className="text-[11px] font-bold text-brand-700 print:hidden" aria-live="polite">{copied === 'amt' ? 'اتنسخ' : 'نسخ'}</span>
          </button>
        </div>
        {inv.instructions && <p className="mt-2 text-xs leading-6 text-ink-600">{inv.instructions}</p>}
      </div>

      <div className="print:hidden">
        <p className="text-sm font-extrabold text-ink-800">٢. ابعت سكرين التحويل باسمك</p>
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-emerald-700 p-4 text-white transition hover:bg-emerald-800">
            <span className="flex min-w-0 items-center gap-3">
              <MessageCircle size={24} className="shrink-0" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-sm font-extrabold">ابعته واتساب على <bdi dir="ltr">{inv.whatsapp}</bdi></span>
                <span className="block text-[11px] text-emerald-50">الرسالة مكتوب فيها رقم الفاتورة <bdi dir="ltr">{inv.number}</bdi> واسمك — بس ضيف السكرين.</span>
              </span>
            </span>
            <ArrowLeft size={18} className="shrink-0" aria-hidden="true" />
          </a>
        )}
        <details className="mt-3 rounded-2xl border border-ink-200 p-4" open={!wa}>
          <summary className="flex min-h-[28px] cursor-pointer items-center text-sm font-bold text-ink-700">{wa ? 'أو ارفعه هنا على طول' : 'ارفع الإيصال'}{reviewing ? ' (تعديل)' : ''}</summary>
          <form onSubmit={submit} className="mt-3 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={meta.ref || 'رقم العملية'}>
                {(p) => <input {...p} dir="ltr" inputMode="numeric" className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="123456789" />}
              </Field>
              <Field label={meta.sender || 'حوّلت من'}>
                {(p) => <input {...p} dir="ltr" inputMode="tel" className="input" value={sender} onChange={(e) => setSender(e.target.value)} placeholder="01xxxxxxxxx" />}
              </Field>
            </div>
            <label className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-ink-300 p-3.5 text-sm text-ink-700 transition hover:border-brand-400 focus-within:border-brand-500">
              {file ? <CheckCircle2 size={20} className="shrink-0 text-emerald-700" aria-hidden="true" /> : <ImagePlus size={20} className="shrink-0 text-brand-600" aria-hidden="true" />}
              <span className="min-w-0 flex-1 truncate">{file ? file.name : 'سكرين التحويل (صورة لحد ٣ ميجا)'}</span>
              <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
            {error && <p role="alert" className="rounded-2xl bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-700">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? <Spinner className="h-4 w-4 border-white/40 border-t-white" /> : <><Send size={16} aria-hidden="true" />ابعت الإيصال للمراجعة</>}
            </button>
          </form>
        </details>
      </div>
    </div>
  )
}
