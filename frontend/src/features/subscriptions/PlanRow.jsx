import { useState } from 'react'
import { KeyRound, Save, Users } from 'lucide-react'
import api from '../../lib/api'
import { fmtMoney, fmtNum } from '../../lib/format'
import { useAction } from '../../hooks/useResource'
import { Card, Field } from '../../components/ui'
import { MONTH_CHOICES, monthsLabel, perMonths, planLabel } from '../../lib/subscriptions'
import { Ltr, Notice, PendingButton } from '../_shared'
import PlanExtras from './PlanExtras'
import { planProblems } from './planForm'

const ALL_MONTHS = Array.from({ length: 24 }, (_, i) => i + 1)
const PREFERRED_EXTRAS = [6, 3, 12]

/** One year-and-subject plan: its price, discount, length and the extra lengths, saved together. */
export default function PlanRow({ plan, onSaved, onSubscribers, onCodes }) {
  const [form, setForm] = useState({
    price: plan.price ?? '', discountPercent: plan.discountPercent || 0, months: plan.months || 2, active: plan.active !== false,
  })
  const [custom, setCustom] = useState(!MONTH_CHOICES.includes(plan.months || 2))
  const [extras, setExtras] = useState(() => (plan.extraOptions || []).map((o) => ({ months: o.months, price: String(o.price) })))
  const [saved, setSaved] = useState(false)
  const [tried, setTried] = useState(false)

  const edit = (next) => { setSaved(false); setForm(next) }
  const set = (k) => (e) => edit({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const setExtra = (i, k, v) => { setSaved(false); setExtras(extras.map((x, j) => (j === i ? { ...x, [k]: v } : x))) }
  const freeMonths = (keep) => ALL_MONTHS.filter((m) => m === keep || (m !== Number(form.months) && !extras.some((x) => x.months === m)))
  const addExtra = () => {
    const free = freeMonths(), m = PREFERRED_EXTRAS.find((v) => free.includes(v)) ?? free[0]
    if (m) { setSaved(false); setExtras([...extras, { months: m, price: '' }]) }
  }
  const removeExtra = (i) => { setSaved(false); setExtras(extras.filter((_, j) => j !== i)) }
  const pickMonths = (e) => {
    if (e.target.value === 'custom') { setSaved(false); setCustom(true) } else { setCustom(false); edit({ ...form, months: Number(e.target.value) }) }
  }

  const price = Number(form.price) || 0, discount = Number(form.discountPercent) || 0
  const final = price ? Math.round(price * (100 - discount)) / 100 : 0

  const save = useAction(() => api.put('/plans', {
    id: plan.id, year: plan.year, subject: plan.subject,
    price: form.price === '' ? null : Number(form.price), discountPercent: discount, months: Number(form.months), active: form.active,
    extraOptions: extras.map((x) => ({ months: Number(x.months), price: Number(x.price) })),
  }), { onSuccess: () => { setSaved(true); setTried(false); onSaved() } })
  // Errors show from the first try to save, then follow the typing.
  const problems = planProblems(form, extras)
  const errors = tried ? problems : {}
  const submit = (e) => {
    e.preventDefault()
    setTried(true)
    if (Object.keys(problems).length === 0) save.run()
  }

  return (
    <Card as="form" mark ink="brand" padding="p-5" onSubmit={submit} noValidate className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-ink-900">{planLabel(plan)}</h3>
          {plan.id && (
            <p className="text-xs text-ink-600">
              <b className="text-emerald-800">{fmtNum(plan.running)}</b> مشترك · <b className="text-amber-800">{fmtNum(plan.pending)}</b> مستني
            </p>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink-600">
          {plan.courses.length ? `بيفتح: ${plan.courses.join('، ')}` : 'لسه مفيش كورسات للسنة دي. أي كورس هتنزّله ليها هيدخل في الاشتراك.'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="السعر (ج.م)" error={errors.price}>
          {(p) => <input {...p} type="number" min="1" className="input" value={form.price} onChange={set('price')} placeholder="مثلاً ٣٠٠" />}
        </Field>
        <Field label="الخصم ٪">
          {(p) => <input {...p} type="number" min="0" max="90" className="input" value={form.discountPercent} onChange={set('discountPercent')} />}
        </Field>
        <Field label="مدة الاشتراك" error={errors.months} className="col-span-2">
          {(p) => (
            <div className="flex gap-2">
              <select {...p} className="input" value={custom ? 'custom' : form.months} onChange={pickMonths}>
                {MONTH_CHOICES.map((m) => <option key={m} value={m}>{monthsLabel(m)}</option>)}
                <option value="custom">عدد تاني…</option>
              </select>
              {custom && <input type="number" min="1" max="24" className="input w-24" value={form.months} onChange={set('months')} aria-label="عدد الشهور" />}
            </div>
          )}
        </Field>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-semibold text-ink-700">
          <input type="checkbox" className="h-5 w-5 accent-brand-600" checked={form.active} onChange={set('active')} />متاح للاشتراك
        </label>
        <p className="text-sm text-ink-700">
          {price ? (
            <>الطالب يدفع <Ltr className="font-bold text-ink-900">{fmtMoney(final)}</Ltr> {perMonths(form.months)}
              {discount > 0 && <del className="ms-1 text-xs text-ink-600"><Ltr>{fmtMoney(price)}</Ltr></del>}</>
          ) : 'حط السعر عشان يظهر للطلاب'}
        </p>
      </div>

      <PlanExtras extras={extras} errors={errors.extras} canAdd={price > 0} freeMonths={freeMonths} onAdd={addExtra} onChange={setExtra} onRemove={removeExtra} />

      <Notice tone="danger">{save.error}</Notice>
      <div className="flex flex-wrap gap-2">
        <PendingButton pending={save.pending} icon={Save}>{saved ? 'اتحفظ' : 'حفظ'}</PendingButton>
        <span role="status" className="sr-only">{saved && `اتحفظ اشتراك ${planLabel(plan)}`}</span>
        {plan.id && <button type="button" onClick={onSubscribers} className="btn-soft"><Users size={16} aria-hidden="true" />المشتركين</button>}
        {plan.id && <button type="button" onClick={onCodes} className="btn-ghost"><KeyRound size={16} aria-hidden="true" />أكواد</button>}
      </div>
    </Card>
  )
}
