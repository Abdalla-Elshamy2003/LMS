import { Link } from 'react-router-dom'
import FAQAccordion from '../../components/marketing/FAQAccordion'
import SectionHead from './SectionHead'
import { FAQ } from './content'

export default function FaqSection() {
  return (
    <section className="mx-auto grid max-w-[82rem] gap-x-16 gap-y-10 px-5 pt-24 sm:px-8 sm:pt-32 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:px-10">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <SectionHead title="اللي بيتسأل كتير" />
        <p className="mt-4 text-base leading-8 text-ink-600">
          سؤالك مش هنا؟ <Link to="/contact" className="font-bold text-brand-700 underline decoration-2 hover:text-brand-800">تواصل معنا</Link>
        </p>
      </div>
      <FAQAccordion items={FAQ} className="max-w-none" />
    </section>
  )
}
