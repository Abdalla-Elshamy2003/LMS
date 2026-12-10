import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Gift, MessageCircle } from 'lucide-react'
import { BONUS_RULE, fmtPlanMoney, storageLabel, teachersLabel } from '../plans'

/** The CTA of every card leads to the existing Contact page with the plan preselected. */
const contactHref = (plan) => `/contact?plan=${plan.key}`

const ENTERPRISE_POINTS = ['عدد مدرسين وطلاب حسب الاتفاق', 'مساحة تخزين مخصصة', 'للمدارس والجامعات والمؤسسات الكبيرة', 'تواصل مباشر مع فريق دروس']

/** Each limit is ticked in the theme's checklist style; `navy` is the tick on the custom plan's ink field. */
const TONES = {
  light: { item: 'text-ink-700', tick: 'bg-brand-100 text-brand-800' },
  navy: { item: 'text-white', tick: 'bg-mint-400 text-ink-950' },
}

function Feature({ tone = 'light', children }) {
  const t = TONES[tone]
  return (
    <li className={`flex items-start gap-2.5 text-sm leading-relaxed ${t.item}`}>
      <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${t.tick}`}><Check size={13} strokeWidth={3} aria-hidden="true" /></span>
      <span>{children}</span>
    </li>
  )
}

/** The custom plan on the board's navy ink field: no price, limits by agreement, a conversation instead of a sign-up. */
function EnterpriseCard({ plan }) {
  return (
    <article className="ink-field-navy flex h-full flex-col rounded-2xl p-6">
      <h3 className="font-display text-xl font-extrabold"><span dir="ltr">{plan.name}</span></h3>
      <p className="mt-3 font-display text-3xl font-extrabold">سعر مخصّص</p>
      <p className="mt-1 text-sm text-brand-100">حسب حجم مؤسستك</p>
      <ul className="mt-5 flex-1 space-y-2.5">
        {ENTERPRISE_POINTS.map((text) => <Feature key={text} tone="navy">{text}</Feature>)}
      </ul>
      <Link to={contactHref(plan)} className="btn mt-6 w-full bg-white text-ink-900 hover:bg-brand-50">
        <MessageCircle size={16} aria-hidden="true" /> تحدث مع فريقنا
      </Link>
    </article>
  )
}

/** One plan as drawn in the approved references: name, monthly price, four limits, the first-payment bonus and a CTA. */
export default function PlanCard({ plan }) {
  if (plan.custom) return <EnterpriseCard plan={plan} />
  return (
    <article className="card flex h-full flex-col p-6">
      <h3 className="font-display text-xl font-extrabold text-ink-900"><span dir="ltr">{plan.name}</span></h3>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="font-display text-4xl font-extrabold text-ink-900" dir="ltr">{fmtPlanMoney(plan.monthlyPrice).replace(' ج.م', '')}</span>
        <span className="text-sm font-semibold text-ink-500">ج.م / شهرياً</span>
      </p>
      <ul className="mt-5 flex-1 space-y-2.5">
        <Feature><b>{teachersLabel(plan.teacherLimit)}</b></Feature>
        <Feature>حتى <b>{plan.studentLimit}</b> طالب نشط</Feature>
        <Feature><b>{storageLabel(plan)}</b> تخزين</Feature>
        <Feature>طالب إضافي <b>{plan.extraStudentPrice} ج.م</b> / شهر</Feature>
      </ul>
      <p className="mt-5 flex items-start gap-2 rounded-xl bg-sun-50 px-3 py-2 text-xs font-bold leading-5 text-sun-800">
        <Gift size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {BONUS_RULE}
      </p>
      <Link to={contactHref(plan)} className="btn-soft mt-5 w-full">
        اختار <span dir="ltr">{plan.name}</span> <ArrowLeft size={16} aria-hidden="true" />
      </Link>
    </article>
  )
}
