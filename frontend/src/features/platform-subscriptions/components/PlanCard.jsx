import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Gift, MessageCircle } from 'lucide-react'
import { BONUS_RULE, UNSTATED, currencyLabel, extraStudentLabel, fmtPlanNumber, storageLabel, studentsLabel, teachersLabel } from '../plans'

/** The CTA of every card leads to the Contact page with the plan preselected; the form sends it the right way. */
const contactHref = (plan) => `/contact?plan=${encodeURIComponent(plan.key)}`

const QUOTE_POINTS = ['عدد مدرسين وطلاب حسب الاتفاق', 'مساحة تخزين مخصصة', 'للمدارس والجامعات والمؤسسات الكبيرة', 'تواصل مباشر مع فريق دروس']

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

/** A quote plan on the board's navy ink field: no price, limits by agreement, a conversation instead of a sign-up. */
function QuoteCard({ plan }) {
  return (
    <article className="ink-field-navy flex h-full flex-col rounded-2xl p-6">
      <h3 className="font-display text-xl font-extrabold"><bdi>{plan.name}</bdi></h3>
      <p className="mt-3 font-display text-3xl font-extrabold">سعر مخصّص</p>
      <p className="mt-1 text-sm text-brand-100">حسب حجم مؤسستك</p>
      <ul className="mt-5 flex-1 space-y-2.5">
        {QUOTE_POINTS.map((point) => <Feature key={point} tone="navy">{point}</Feature>)}
      </ul>
      <Link to={contactHref(plan)} className="btn mt-6 w-full bg-white text-ink-900 hover:bg-brand-50">
        <MessageCircle size={16} aria-hidden="true" /> اطلب عرض سعر
      </Link>
    </article>
  )
}

/** One plan as drawn in the approved references: name, monthly price, four limits, the first-payment bonus and a CTA. */
export default function PlanCard({ plan }) {
  if (plan.custom) return <QuoteCard plan={plan} />
  return (
    <article className="card flex h-full flex-col p-6">
      <h3 className="font-display text-xl font-extrabold text-ink-900"><bdi>{plan.name}</bdi></h3>
      {plan.monthlyPrice == null ? <p className="mt-3 font-bold text-ink-600">السعر غير متاح</p> : (
        <p className="mt-3 flex items-baseline gap-2">
          <span className="font-display text-4xl font-extrabold text-ink-900" dir="ltr">{fmtPlanNumber(plan.monthlyPrice)}</span>
          <span className="text-sm font-semibold text-ink-500">{currencyLabel(plan.currency)} / شهرياً</span>
        </p>
      )}
      <ul className="mt-5 flex-1 space-y-2.5">
        <Feature>المدرسين: <b>{teachersLabel(plan.teacherLimit)}</b></Feature>
        <Feature>الطلاب: <b>{studentsLabel(plan.studentLimit)}</b></Feature>
        <Feature>التخزين: <b>{storageLabel(plan)}</b></Feature>
        <Feature>طالب إضافي: <b>{extraStudentLabel(plan)}</b>{plan.extraStudentPrice != null && ' / شهر'}</Feature>
      </ul>
      {plan.purchasable ? (
        <>
          <p className="mt-5 flex items-start gap-2 rounded-xl bg-sun-50 px-3 py-2 text-xs font-bold leading-5 text-sun-800">
            <Gift size={14} className="mt-0.5 shrink-0" aria-hidden="true" /> {BONUS_RULE}
          </p>
          <Link to={contactHref(plan)} className="btn-soft mt-5 w-full">
            اختار <bdi>{plan.name}</bdi> <ArrowLeft size={16} aria-hidden="true" />
          </Link>
        </>
      ) : (
        <>
          <p className="mt-5 rounded-xl bg-ink-50 px-3 py-2 text-xs font-bold leading-5 text-ink-600">
            {plan.availability === 'NOT_EFFECTIVE' ? 'الخطة دي لسه ما بدأتش.' : `الاشتراك في الخطة دي مش متاح أونلاين حالياً، وأي بند «${UNSTATED}» اسأل عنه فريق دروس.`}
          </p>
          <Link to={contactHref(plan)} className="btn-soft mt-5 w-full"><MessageCircle size={16} aria-hidden="true" /> تواصل معنا</Link>
        </>
      )}
    </article>
  )
}
