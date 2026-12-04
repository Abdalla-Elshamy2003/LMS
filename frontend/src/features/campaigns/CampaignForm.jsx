import { useState } from 'react'
import { Send } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Field, Section } from '../../components/ui'
import { FilterChips, Notice, PendingButton } from '../_shared'
import { AUDIENCES, CHANNELS, blankCampaign } from './campaigns.config'

const CHANNEL_BASE = 'inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition'
const CHANNEL_ON = 'border-brand-600 bg-brand-600 text-white'
const CHANNEL_OFF = 'border-ink-300 bg-white text-ink-700 hover:border-ink-400 hover:bg-ink-50'

/** Writes and sends one announcement. The page owns `form` so a new discount can draft it. */
export default function CampaignForm({ form, setForm, onSent }) {
  const [invalid, setInvalid] = useState('')
  const [recipients, setRecipients] = useState(null)
  const send = useAction(() => api.post('/communication/broadcast', form), {
    onSuccess: (result) => { setRecipients(result.recipients); setForm(blankCampaign()); onSent() },
  })

  const toggleChannel = (channel) => {
    if (channel.locked) return
    setForm((f) => ({ ...f, channels: f.channels.includes(channel.key) ? f.channels.filter((c) => c !== channel.key) : [...f.channels, channel.key] }))
  }
  const submit = (e) => {
    e.preventDefault()
    setRecipients(null); send.clearError()
    if (!form.title.trim() || !form.body.trim()) { setInvalid('العنوان والنص مطلوبان'); return }
    setInvalid('')
    send.run()
  }

  return (
    <Section title="حملة جديدة" description="إعلان أو رسالة تسويقية لجمهورك" className="lg:col-span-3">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="العنوان" required>
          {(p) => <input {...p} className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="عرض خاص على كورسات الترم الجديد" />}
        </Field>
        <Field label="نص الرسالة" required>
          {(p) => <textarea {...p} className="input" rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="اكتب رسالتك هنا..." />}
        </Field>
        <div>
          <p className="label">الجمهور المستهدف</p>
          <FilterChips label="الجمهور المستهدف" value={form.audience} onChange={(audience) => setForm({ ...form, audience })} options={AUDIENCES} />
        </div>
        <div>
          <p className="label" id="campaign-channels">قنوات الإرسال</p>
          <div role="group" aria-labelledby="campaign-channels" className="flex flex-wrap gap-2">
            {CHANNELS.map((c) => {
              const on = form.channels.includes(c.key)
              return (
                <button key={c.key} type="button" aria-pressed={on} aria-disabled={c.locked || undefined} onClick={() => toggleChannel(c)}
                  className={`${CHANNEL_BASE} ${on ? CHANNEL_ON : CHANNEL_OFF} ${c.locked ? 'cursor-default' : ''}`}>
                  <c.icon size={15} aria-hidden="true" />{c.label}
                </button>
              )
            })}
          </div>
          <p className="field-hint">قناة «داخل المنصة» مفعّلة دائماً كحد أدنى مضمون الوصول.</p>
        </div>
        <Notice tone="danger">{invalid || send.error}</Notice>
        <Notice tone="success">{recipients != null && `تم الإرسال إلى ${fmtNum(recipients)} مستلم`}</Notice>
        <PendingButton pending={send.pending} icon={Send} className="btn-primary w-full">إرسال الحملة</PendingButton>
      </form>
    </Section>
  )
}
