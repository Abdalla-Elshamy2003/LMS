import { Link } from 'react-router-dom'
import { Gift, Info, Layers } from 'lucide-react'
import { BONUS_RULE, PLANS, planByKey, planPriceLabel, storageShort, teachersLabel, teachersOverLimit } from '../plans'

/** The chosen plan at a glance: name, price, its four limits, the bonus rule and a way back to the plans page. */
function PlanSummary({ plan }) {
  const chips = plan.custom
    ? ['حدود حسب الاتفاق', 'تخزين مخصص', 'عرض سعر من فريق دروس']
    : [teachersLabel(plan.teacherLimit), `${plan.studentLimit} طالب نشط`, storageShort(plan), `طالب إضافي: ${plan.extraStudentPrice} ج.م`]
  return (
    <div className="mt-3 rounded-2xl border border-brand-200 bg-brand-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Layers size={20} aria-hidden="true" /></span>
          <div>
            <p className="text-xs font-semibold text-ink-600">الخطة المختارة</p>
            <p className="font-display font-bold text-ink-900"><span dir="ltr">{plan.name}</span> · {planPriceLabel(plan)}</p>
          </div>
        </div>
        <Link to="/plans" className="text-sm font-bold text-brand-700 underline underline-offset-4 hover:text-brand-800">تغيير الخطة</Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {chips.map((c) => <span key={c} className="chip border border-brand-200 bg-white text-ink-700">{c}</span>)}
      </div>
      {!plan.custom && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-sun-50 px-3 py-2 text-xs font-bold leading-5 text-sun-800">
          <Gift size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {BONUS_RULE} — مش فترة تجريبية، وبتتطبق مرة واحدة بس.
        </p>
      )}
    </div>
  )
}

/**
 * The optional plan field of the Contact form. The value is a plan key or '' for "no plan"; the summary appears
 * only once a plan is chosen, so the form without a plan looks exactly as it always did.
 */
export default function PlanSelector({ value, onChange }) {
  const plan = planByKey(value)
  return (
    <div>
      <label className="label" htmlFor="contact-plan">الخطة المطلوبة <span className="font-normal text-ink-500">(اختياري)</span></label>
      <select id="contact-plan" className="input" value={plan?.key || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">بدون خطة محددة</option>
        {PLANS.map((p) => <option key={p.key} value={p.key}>{p.name} — {planPriceLabel(p)}</option>)}
      </select>
      {plan && <PlanSummary plan={plan} />}
    </div>
  )
}

/** How many teachers the applicant expects to seat, against the chosen plan's limit. Shown only with a plan. */
export function ExpectedTeachersField({ plan, value, onChange }) {
  if (!plan) return null
  const over = teachersOverLimit(plan, value)
  return (
    <div>
      <label className="label" htmlFor="contact-expected-teachers">عدد المدرسين المتوقع</label>
      <input id="contact-expected-teachers" type="number" min="1" step="1" inputMode="numeric" className="input" dir="ltr"
        value={value} onChange={(e) => onChange(e.target.value)} placeholder={plan.custom ? 'مثلاً 12' : String(plan.teacherLimit)} />
      <p className={`field-hint ${over ? 'font-bold text-amber-700' : ''}`}>
        {plan.custom
          ? 'عدد المدرسين في Enterprise بيتحدد بالاتفاق.'
          : over
            ? `فوق حد خطة ${plan.name} (${teachersLabel(plan.teacherLimit)}) — ممكن تختار خطة أكبر أو Enterprise.`
            : `الحد في ${plan.name}: ${teachersLabel(plan.teacherLimit)}`}
      </p>
    </div>
  )
}

/**
 * What happens after the request is sent. Informational only: the InstaPay details, the receipt and the review are
 * handled by the team after the request, and no account is activated before the payment is verified.
 */
export function PlanPaymentNotice({ plan }) {
  if (!plan) return null
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm leading-7 text-brand-900">
      <Info size={18} className="mt-1 shrink-0 text-brand-600" aria-hidden="true" />
      <p>
        {plan.custom
          ? <>بعد ما تبعت الطلب، فريق دروس هيتواصل معاك لتحديد الحدود والسعر المناسبين. <b>مفيش حساب بيتفعّل</b> قبل الاتفاق وتأكيد الدفع.</>
          : <>بعد ما تبعت الطلب، فريق دروس هيبعتلك تفاصيل الدفع عبر <b>InstaPay</b> ({planPriceLabel(plan)}) ويراجع التحويل بنفسه. <b>حسابك مش بيتفعّل</b> غير بعد تأكيد وصول الدفع.</>}
      </p>
    </div>
  )
}
