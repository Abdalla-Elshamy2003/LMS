import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { Section } from '../../components/ui'

const STEPS = [
  { to: '/app/center/teachers', title: 'ضيف المدرسين', text: 'اسم المدرس ومادته ونسبة السنتر من الحصة.' },
  { to: '/app/center/teachers', title: 'اعمل المجموعات', text: 'لكل مدرس: الأيام والساعة وسعر الحصة والقاعة.' },
  { to: '/app/center/students', title: 'اكتب أسماء الطلاب', text: 'اسم في كل سطر — كل طالب بياخد كود وQR لوحده.' },
  { to: '/app/center/cards', title: 'اطبع الكارتات', text: 'الكارت عليه المدرس والمادة والمعاد واسم السنتر.' },
  { to: '/app/center/scan', title: 'امسح عند الباب', text: 'بالموبايل أو قارئ الباركود — الحضور والفلوس بيتسجلوا لوحدهم.' },
]

/** A new center has no teachers yet: the five steps that set it up, in the order they are done. */
export default function HomeOnboarding() {
  return (
    <Section title="يلا نجهّز السنتر في ٥ خطوات" description="ابدأ بالمدرسين، والباقي هيمشي ورا بعضه." className="max-w-3xl">
      <ol className="divide-y divide-ink-100">
        {STEPS.map(({ to, title, text }, i) => (
          <li key={title}>
            <Link to={to} className="group -mx-2 flex items-center gap-4 rounded-xl px-2 py-3.5 transition duration-150 hover:bg-brand-50">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-600 font-display text-lg font-bold text-white" aria-hidden="true">
                {(i + 1).toLocaleString('ar-EG')}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink-900 group-hover:text-brand-800">{title}</span>
                <span className="mt-0.5 block text-sm text-ink-600">{text}</span>
              </span>
              <ChevronLeft size={18} className="shrink-0 text-ink-400" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
    </Section>
  )
}
