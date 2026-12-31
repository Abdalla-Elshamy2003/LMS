import { Link } from 'react-router-dom'
import { Gift, Info, Layers, RotateCw } from 'lucide-react'
import { BONUS_RULE, extraStudentLabel, planPriceLabel, storageShort, studentsLabel, teachersLabel, teachersOverLimit } from '../plans'

/** The chosen plan at a glance: name, price, its four limits, the bonus rule and a way back to the plans page. */
function PlanSummary({ plan }) {
  const chips = plan.custom
    ? ['حدود حسب الاتفاق', 'تخزين مخصص', 'عرض سعر من فريق دروس']
    : [`المدرسين: ${teachersLabel(plan.teacherLimit)}`, `الطلاب: ${studentsLabel(plan.studentLimit)}`,
      <>التخزين: <bdi>{storageShort(plan)}</bdi></>, `طالب إضافي: ${extraStudentLabel(plan)}`]
  return (
    <div className="mt-3 rounded-2xl border border-brand-200 bg-brand-50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white"><Layers size={20} aria-hidden="true" /></span>
          <div>
            <p className="text-xs font-semibold text-ink-600">الخطة المختارة</p>
            <p className="font-display font-bold text-ink-900"><bdi>{plan.name}</bdi> · {planPriceLabel(plan)}</p>
          </div>
        </div>
        <Link to="/plans" className="text-sm font-bold text-brand-700 underline underline-offset-4 hover:text-brand-800">تغيير الخطة</Link>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {chips.map((c, i) => <span key={i} className="chip border border-brand-200 bg-white text-ink-700">{c}</span>)}
      </div>
      {plan.purchasable && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-sun-50 px-3 py-2 text-xs font-bold leading-5 text-sun-800">
          <Gift size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {BONUS_RULE} — مش فترة تجريبية، وبتتطبق مرة واحدة بس.
        </p>
      )}
    </div>
  )
}

/**
 * The optional plan field of the Contact form, listing the published catalogue. `catalogue` is usePlatformPlans();
 * `missing` says the link asked for a plan the catalogue does not hold. A failed load never blocks a plain message.
 */
export default function PlanSelector({ catalogue, plan, missing = false, onChange }) {
  const { data: plans, loading, error, reload } = catalogue
  return (
    <div>
      <label className="label" htmlFor="contact-plan">الخطة المطلوبة <span className="font-normal text-ink-500">(اختياري)</span></label>
      <select id="contact-plan" className="input" value={plan?.key || ''} disabled={!plans?.length} onChange={(e) => onChange(e.target.value)}>
        <option value="">{loading && !plans ? 'جارٍ تحميل الخطط…' : 'بدون خطة محددة'}</option>
        {(plans || []).map((p) => <option key={p.id} value={p.key}>{p.name} — {planPriceLabel(p)}</option>)}
      </select>
      {error && !plans && (
        <p role="alert" className="mt-2 flex flex-wrap items-center gap-2 text-xs font-bold text-rose-700">
          تعذّر تحميل الخطط. تقدر تبعت رسالة عادية أو تحاول تاني.
          <button type="button" onClick={reload} className="btn-ghost btn-sm"><RotateCw size={14} aria-hidden="true" /> إعادة المحاولة</button>
        </p>
      )}
      {missing && <p role="status" className="mt-2 text-xs font-bold text-amber-700">الخطة اللي في الرابط مش متاحة حالياً. اختار خطة من القائمة.</p>}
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
        value={value} onChange={(e) => onChange(e.target.value)} placeholder="1" />
      <p className={`field-hint ${over ? 'font-bold text-amber-700' : ''}`}>
        {plan.custom
          ? <>عدد المدرسين في <bdi>{plan.name}</bdi> بيتحدد بالاتفاق.</>
          : over
            ? `فوق حد خطة ${plan.name} (${teachersLabel(plan.teacherLimit)}) — ممكن تختار خطة أكبر.`
            : `الحد في ${plan.name}: ${teachersLabel(plan.teacherLimit)}`}
      </p>
    </div>
  )
}

/** What happens after sending, by how the chosen plan is sold. Nothing here claims a payment or an activation. */
export function PlanNextStepNotice({ plan }) {
  if (!plan) return null
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm leading-7 text-brand-900">
      <Info size={18} className="mt-1 shrink-0 text-brand-600" aria-hidden="true" />
      <p>
        {plan.purchasable
          ? <>بعد الإرسال هتاخد رقم طلب وفاتورة بقيمة الخطة، وتتابعهم من صفحة المتابعة. <b>حسابك مش بيتفعّل</b> غير بعد مراجعة الدفع.</>
          : <>ده طلب تواصل بخصوص الخطة: فريق دروس هيرد عليك بالتفاصيل، <b>ومفيش فاتورة هتتعمل</b>.</>}
      </p>
    </div>
  )
}
