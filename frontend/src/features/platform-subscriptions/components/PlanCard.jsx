import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Gift, MessageCircle } from 'lucide-react'
import { BONUS_RULE, fmtPlanMoney, storageLabel, teachersLabel } from '../plans'

/** The CTA of every card leads to the existing Contact page with the plan preselected. */
const contactHref = (plan) => `/contact?plan=${plan.key}`

function Feature({ children }) {
  return (
    <li className="flex items-center gap-2 text-sm text-ink-700">
      <Check size={16} className="shrink-0 text-brand-600" aria-hidden="true" /> <span>{children}</span>
    </li>
  )
}

/** The dark card for the custom plan: no price, limits by agreement, a conversation instead of a sign-up. */
function EnterpriseCard({ plan }) {
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b2e47] via-[#0a2335] to-[#05111c] p-6 text-white shadow-card">
      <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[#0e7490]/40 blur-3xl" aria-hidden="true" />
      <h3 className="relative text-xl font-black"><span dir="ltr">{plan.name}</span></h3>
      <p className="relative mt-3 text-3xl font-black">سعر مخصّص</p>
      <p className="relative mt-1 text-sm text-sky-100/80">حسب حجم مؤسستك</p>
      <ul className="relative mt-5 flex-1 space-y-2.5">
        {['عدد مدرسين وطلاب حسب الاتفاق', 'مساحة تخزين مخصصة', 'للمدارس والجامعات والمؤسسات الكبيرة', 'تواصل مباشر مع فريق دروس'].map((text) => (
          <li key={text} className="flex items-center gap-2 text-sm text-sky-50">
            <Check size={16} className="shrink-0 text-sky-300" aria-hidden="true" /> <span>{text}</span>
          </li>
        ))}
      </ul>
      <Link to={contactHref(plan)} className="btn relative mt-6 w-full bg-white text-brand-900 hover:bg-sky-50">
        <MessageCircle size={16} /> تحدث مع فريقنا
      </Link>
    </article>
  )
}

/** One plan as drawn in the approved references: name, monthly price, four limits, the first-payment bonus and a CTA. */
export default function PlanCard({ plan }) {
  if (plan.custom) return <EnterpriseCard plan={plan} />
  return (
    <article className="card flex h-full flex-col p-6">
      <h3 className="text-xl font-black text-ink-800"><span dir="ltr">{plan.name}</span></h3>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="text-4xl font-black text-ink-900" dir="ltr">{fmtPlanMoney(plan.monthlyPrice).replace(' ج.م', '')}</span>
        <span className="text-sm font-semibold text-ink-500">ج.م / شهرياً</span>
      </p>
      <ul className="mt-5 flex-1 space-y-2.5">
        <Feature><b>{teachersLabel(plan.teacherLimit)}</b></Feature>
        <Feature>حتى <b>{plan.studentLimit}</b> طالب نشط</Feature>
        <Feature><b>{storageLabel(plan)}</b> تخزين</Feature>
        <Feature>طالب إضافي <b>{plan.extraStudentPrice} ج.م</b> / شهر</Feature>
      </ul>
      <p className="mt-5 flex items-start gap-2 rounded-2xl bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">
        <Gift size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {BONUS_RULE}
      </p>
      <Link to={contactHref(plan)} className="btn mt-5 w-full border border-brand-200 bg-white text-brand-700 hover:bg-brand-50">
        اختار <span dir="ltr">{plan.name}</span> <ArrowLeft size={16} />
      </Link>
    </article>
  )
}
