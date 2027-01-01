import { useState } from 'react'
import { Send } from 'lucide-react'
import api from '../../lib/api'
import { fmtNum } from '../../lib/format'
import { useAction, useResource } from '../../hooks/useResource'
import { Field, Section } from '../../components/ui'
import { ConfirmDialog, FilterChips, Notice, PendingButton } from '../_shared'
import { AUDIENCES, BODY_MAX, TITLE_MAX, audienceLabel, blankCampaign, campaignProblem, channelStates } from './campaigns.config'

const CHANNEL_BASE = 'inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition'
const CHANNEL_ON = 'border-brand-600 bg-brand-600 text-white'
const CHANNEL_OFF = 'border-ink-300 bg-white text-ink-700 hover:border-ink-400 hover:bg-ink-50'
const CHANNEL_UNAVAILABLE = 'cursor-not-allowed border-ink-200 bg-ink-50 text-ink-400'

/** Writes and sends one announcement, after showing who it will reach. The page owns `form` so a new discount can draft it. */
export default function CampaignForm({ form, setForm, onSent }) {
  const [problem, setProblem] = useState(null)
  const [asking, setAsking] = useState(false)
  const [sentTo, setSentTo] = useState(null)
  const reach = useResource('/communication/audience', { params: { audience: form.audience } })
  // While another audience loads, the last count belongs to the previous one.
  const audience = reach.data?.audience === form.audience ? reach.data : null
  const channels = channelStates(audience)
  const chosen = channels.filter((c) => c.locked || (!c.off && form.channels.includes(c.key)))

  const send = useAction(() => api.post('/communication/broadcast', { ...form, title: form.title.trim(), body: form.body.trim(), channels: chosen.map((c) => c.key) }), {
    onSuccess: (result) => { setAsking(false); setSentTo(result.recipients); setForm(blankCampaign()); onSent() },
  })

  const set = (key) => (e) => { setForm({ ...form, [key]: e.target.value }); setProblem(null) }
  const toggleChannel = (key) =>
    setForm((f) => ({ ...f, channels: f.channels.includes(key) ? f.channels.filter((c) => c !== key) : [...f.channels, key] }))
  const errorOf = (field) => (problem?.field === field ? problem.message : undefined)
  const submit = (e) => {
    e.preventDefault()
    const found = campaignProblem(form)
    setSentTo(null); send.clearError(); setProblem(found)
    if (!found) setAsking(true)
  }

  return (
    <Section title="حملة جديدة" description="إعلان أو رسالة تسويقية لجمهورك" className="lg:col-span-3">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="العنوان" required error={errorOf('title')}>
          {(p) => <input {...p} className="input" maxLength={TITLE_MAX} value={form.title} onChange={set('title')} placeholder="عرض خاص على كورسات الترم الجديد" />}
        </Field>
        <Field label="نص الرسالة" required error={errorOf('body')} hint={`${fmtNum(form.body.length)} من ${fmtNum(BODY_MAX)} حرف`}>
          {(p) => <textarea {...p} className="input" rows={4} maxLength={BODY_MAX} value={form.body} onChange={set('body')} placeholder="اكتب رسالتك هنا..." />}
        </Field>
        <div>
          <p className="label">الجمهور المستهدف</p>
          <FilterChips label="الجمهور المستهدف" value={form.audience} onChange={(value) => setForm({ ...form, audience: value })} options={AUDIENCES} />
          <p className="field-hint" aria-live="polite">{audience ? `هتوصل لـ ${fmtNum(audience.recipients)} شخص` : reach.error ? 'تعذّر حساب عدد المستلمين' : 'بنحسب عدد المستلمين…'}</p>
        </div>
        <div>
          <p className="label" id="campaign-channels">قنوات الإرسال</p>
          <div role="group" aria-labelledby="campaign-channels" className="flex flex-wrap gap-2">
            {channels.map((c) => {
              const on = chosen.some((x) => x.key === c.key)
              return (
                <button key={c.key} type="button" aria-pressed={on} disabled={c.off} aria-disabled={c.locked || undefined}
                  onClick={() => { if (!c.locked) toggleChannel(c.key) }}
                  className={`${CHANNEL_BASE} ${c.off ? CHANNEL_UNAVAILABLE : on ? CHANNEL_ON : CHANNEL_OFF} ${c.locked ? 'cursor-default' : ''}`}>
                  <c.icon size={15} aria-hidden="true" />{c.label}{c.note && <span className="text-xs font-normal">({c.note})</span>}
                </button>
              )
            })}
          </div>
          <p className="field-hint">«داخل المنصة» شغّالة دايماً عشان الرسالة توصل للكل.</p>
        </div>
        <Notice tone="success">{sentTo != null && `الحملة اتبعتت لـ ${fmtNum(sentTo)} شخص. لو اخترت قنوات تانية، حالتها هتظهر في «الحملات السابقة».`}</Notice>
        <PendingButton icon={Send} className="btn-primary w-full">راجع وابعت</PendingButton>
      </form>

      {asking && <ConfirmDialog tone="brand" onClose={() => setAsking(false)} title="تبعت الحملة دلوقتي؟" icon={Send} confirmLabel="ابعت الحملة"
        pending={send.pending} error={send.error || (reach.error && 'تعذّر حساب عدد المستلمين، جرّب تاني.')}
        disabled={!audience || audience.recipients === 0} onConfirm={send.run}>
        <p className="text-base font-bold text-ink-900">{form.title}</p>
        {audience?.recipients === 0
          ? <p className="font-semibold text-rose-700">مفيش حد في الجمهور ده لسه. اختار جمهور تاني.</p>
          : <p>هتوصل لـ <b>{audience ? fmtNum(audience.recipients) : '…'}</b> شخص ({audienceLabel(form.audience)})، عن طريق {chosen.map((c) => c.label).join(' و')}.</p>}
        <p>بعد الإرسال مش هينفع ترجّعها أو تعدّلها.</p>
      </ConfirmDialog>}
    </Section>
  )
}
