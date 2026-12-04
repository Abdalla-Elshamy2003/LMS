import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import MarkerStroke, { Underlined } from '../../components/board/MarkerStroke'
import SectionHead from './SectionHead'
import { FEATURE_GROUPS, INK } from './content'

function Feature({ feature, ink, order }) {
  return (
    <li className="flex gap-4">
      <MarkerStroke shape="tick" ink={ink} width={5} delay={120 + (order % 2) * 140} duration={450} className="mt-1 h-7 w-7 shrink-0" />
      <div className="min-w-0">
        <h4 className="font-display text-[1.375rem] font-extrabold leading-snug text-ink-900">{feature.title}</h4>
        <p className="mt-2 text-[0.9375rem] leading-8 text-ink-600">{feature.desc}</p>
      </div>
    </li>
  )
}

/** One group of features under its handwritten note. */
function Group({ who, ink, items }) {
  return (
    <div>
      <h3 className={`marker-note w-fit -rotate-2 text-[1.75rem] leading-none ${INK[ink].label}`}><Underlined ink={ink} delay={150}>{who}</Underlined></h3>
      <ul className="mt-7 grid gap-x-12 gap-y-9 sm:grid-cols-2">
        {items.map((feature, i) => <Feature key={feature.title} feature={feature} ink={ink} order={i} />)}
      </ul>
    </div>
  )
}

/** What the platform does, written on the board in three groups (teacher, student, parent) rather than boxed into cards. */
export default function FeaturesSection() {
  return (
    <section className="mx-auto grid max-w-[82rem] gap-x-16 gap-y-12 px-5 pt-24 sm:px-8 sm:pt-32 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:px-10">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <SectionHead title={<>مش مجرد فيديوهات.. <Underlined ink="sun">منظومة كاملة</Underlined></>}>
          كل اللي المستر والطالب وولي الأمر محتاجينه، في مكان واحد ومترابط.
        </SectionHead>
        <Link to="/features" className="btn-outline mt-7">شوف كل المميزات <ArrowLeft size={16} aria-hidden="true" /></Link>
      </div>
      <div className="space-y-14">
        {FEATURE_GROUPS.map((group) => <Group key={group.who} {...group} />)}
      </div>
    </section>
  )
}
