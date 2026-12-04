import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import SectionHead from './SectionHead'
import { AI } from './content'

/** The assistant's three jobs, on the inked side of the board. */
export default function AiBand() {
  return (
    <section className="ink-field mt-24 sm:mt-32">
      <div className="mx-auto grid max-w-[82rem] gap-x-16 gap-y-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] xl:px-10">
        <div>
          <SectionHead tone="ink" title="الذكاء الاصطناعي بيشتغل مع المستر.. مش بداله">
            كل حاجة بيولّدها النظام بتتراجع من المستر قبل ما تظهر للطالب. الهدف توفير ساعات التحضير، مش استبدال الشرح.
          </SectionHead>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link to="/features" className="btn btn-lg bg-white text-brand-800 hover:bg-brand-50">شوف كل المميزات <ArrowLeft size={18} aria-hidden="true" /></Link>
            <p className="marker-note -rotate-2 text-xl text-sun-300">مدعوم بـ <bdi dir="ltr">Gemini</bdi></p>
          </div>
        </div>
        <ul className="divide-y divide-white/25 border-y border-white/25">
          {AI.map(({ icon: Icon, title, desc }) => (
            <li key={title} className="flex gap-5 py-7">
              <Icon size={30} strokeWidth={2.2} aria-hidden="true" className="mt-1 shrink-0 text-mint-300" />
              <div>
                <h3 className="font-display text-2xl font-extrabold leading-snug">{title}</h3>
                <p className="mt-2 text-[0.9375rem] leading-8 text-brand-100">{desc}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
