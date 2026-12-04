import { useState } from 'react'
import { Save } from 'lucide-react'
import api from '../../lib/api'
import { useAction, useResource } from '../../hooks/useResource'
import { ErrorState, Field, Skeleton, Tag } from '../../components/ui'
import PaymentIcon, { METHOD_META } from '../../components/payments/PaymentIcon'
import { Ltr, Notice, PendingButton } from '../_shared'
import { money } from './invoices'

const GATEWAY_KEYS = ['MANARAH_FAWATERAK_API_KEY', 'MANARAH_FAWATERAK_VENDOR_KEY']

/** Whether students can use the method right now, in words. */
function methodStatus(method, enabled) {
  if (!enabled) return { label: 'مقفولة', tone: 'neutral' }
  if (method.gateway && !method.ready) return { label: 'مستنية مفاتيح البوابة على السيرفر', tone: 'warning' }
  return { label: 'مفعّلة للطلاب', tone: 'success' }
}

/** How students pay the platform: one form per method (account, fee, instructions, on/off). */
export default function PaymentMethods() {
  const methods = useResource('/admin/payment-methods')
  return (
    <section className="space-y-4">
      <div>
        <h2 className="section-title">طرق الدفع</h2>
        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-600">
          الفلوس بتوصل للمنصة على الحسابات دي، والطالب بيشوف بس الطرق المفعّلة. فودافون كاش وإنستاباي: بيحوّل ويبعت السكرين (هنا أو واتساب) وإنت بتأكّد.
          فوري: بياخد كود ويدفعه في أي فرع، وبيتأكد لوحده من بوابة فواتيرك. الرسوم بتتضاف على سعر المدرس في الفاتورة.
        </p>
      </div>
      {methods.data ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {methods.data.map((m) => <MethodForm key={m.code} method={m} />)}
        </div>
      ) : methods.loading ? (
        <div className="grid gap-4 lg:grid-cols-3" role="status" aria-label="جارٍ تحميل طرق الدفع">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-80 w-full" />)}
        </div>
      ) : <div className="card"><ErrorState message={methods.error} onRetry={methods.reload} /></div>}
    </section>
  )
}

function MethodForm({ method }) {
  const [form, setForm] = useState({
    enabled: method.enabled, account: method.account, accountName: method.accountName, instructions: method.instructions,
    feePercent: method.feePercent ?? 0, whatsapp: method.whatsapp || '',
  })
  const [saved, setSaved] = useState(false)
  const meta = METHOD_META[method.code] || {}
  const status = methodStatus(method, form.enabled)
  const set = (k) => (e) => { setSaved(false); setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }) }
  const save = useAction(
    () => api.put(`/admin/payment-methods/${method.code}`, { ...form, feePercent: Number(form.feePercent) || 0 }),
    { onSuccess: () => setSaved(true) },
  )
  const fee = Number(form.feePercent)

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.run() }} className="card flex flex-col gap-4 p-5">
      <div className="flex items-start gap-3">
        <PaymentIcon code={method.code} size={44} className="shrink-0" />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-bold text-ink-900">{meta.label || method.name}</h3>
          <Tag tone={status.tone} className="mt-1">{status.label}</Tag>
        </div>
        <label className="flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 text-sm font-semibold text-ink-700">
          <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={form.enabled} onChange={set('enabled')} />تفعيل
        </label>
      </div>

      {method.gateway ? (
        <Notice tone={method.ready ? 'success' : 'warning'}>
          {method.ready ? 'بوابة فواتيرك متوصلة: الطالب بياخد كود فوري والدفع بيتأكد لوحده.' : (
            <span className="font-normal leading-relaxed">
              محتاج مفاتيح فواتيرك على السيرفر (<Ltr className="font-mono">{GATEWAY_KEYS[0]}</Ltr> و <Ltr className="font-mono">{GATEWAY_KEYS[1]}</Ltr>)
              ورابط الموقع <Ltr className="font-mono">MANARAH_PUBLIC_APP_URL</Ltr>. لحد ما تتحط، فوري مش هيظهر للطلاب.
            </span>
          )}
        </Notice>
      ) : (
        <>
          <Field label={meta.account || 'الحساب'}>
            {(p) => <input {...p} dir="ltr" className="input" value={form.account} onChange={set('account')} />}
          </Field>
          <Field label="اسم صاحب الحساب" hint="اللي هيظهر للطالب وهو بيحوّل">
            {(p) => <input {...p} className="input" value={form.accountName} onChange={set('accountName')} />}
          </Field>
          <Field label="واتساب استلام السكرين">
            {(p) => <input {...p} dir="ltr" inputMode="tel" className="input" value={form.whatsapp} onChange={set('whatsapp')} placeholder="01xxxxxxxxx" />}
          </Field>
        </>
      )}
      <Field label="رسوم التحويل ٪ (بتتضاف على الطالب)"
        hint={fee > 0 ? <>اشتراك بـ١٠٠ ج.م يبقى <Ltr>{money(100 + fee)}</Ltr></> : undefined}>
        {(p) => <input {...p} type="number" min="0" max="50" step="0.5" dir="ltr" className="input" value={form.feePercent} onChange={set('feePercent')} />}
      </Field>
      <Field label="تعليمات للطالب">
        {(p) => <textarea {...p} rows={2} className="input" value={form.instructions} onChange={set('instructions')} placeholder="مثلاً: حوّل المبلغ بالظبط واكتب رقم العملية" />}
      </Field>

      <Notice tone="danger">{save.error}</Notice>
      <PendingButton pending={save.pending} icon={Save} className="btn-primary mt-auto w-full">
        <span role="status">{saved ? 'اتحفظ' : 'حفظ'}</span>
      </PendingButton>
    </form>
  )
}
