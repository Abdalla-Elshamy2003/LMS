import { MessageCircle, Phone, Mail, Clock } from 'lucide-react'
import PageHero from '../components/marketing/PageHero'
import Pinned from '../components/board/Pinned'
import { Circled } from '../components/board/MarkerStroke'
import { usePageMeta } from '../lib/seo'
import MarketingPage from '../features/marketing/MarketingPage'
import ContactForm from '../features/marketing/ContactForm'
import { INK_TILE } from '../features/marketing/inks'
import { CONTACT_EMAIL, PHONE_HREF, PHONE_LABEL, WHATSAPP_HREF } from '../features/marketing/contactChannels'

const CHANNELS = [
  { icon: MessageCircle, ink: 'mint', title: 'واتساب', value: 'راسلنا على واتساب', href: WHATSAPP_HREF, external: true },
  { icon: Phone, ink: 'blue', title: 'اتصل بنا', value: PHONE_LABEL, href: PHONE_HREF, ltr: true },
  { icon: Mail, ink: 'grape', title: 'البريد الإلكتروني', value: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}`, ltr: true },
]

export default function Contact() {
  usePageMeta({
    title: 'تواصل معنا',
    description: 'راسل فريق دروس على واتساب أو البريد أو بالنموذج، وهنرد عليك في أسرع وقت. من الأحد للخميس، من 9 صباحاً إلى 6 مساءً.',
    path: '/contact',
  })
  return (
    <MarketingPage>
      <PageHero title={<><Circled>تواصل</Circled> معنا</>}
        subtitle="جاهزين نساعدك تبدأ أكاديميتك الرقمية. راسلنا وهنرد عليك في أسرع وقت." />

      <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-20 pt-14 lg:grid-cols-12 lg:gap-14 lg:pb-28">
        <div className="lg:col-span-5">
          <ul className="divide-y divide-ink-200 border-y border-ink-200">
            {CHANNELS.map(({ icon: Icon, ink, title, value, href, external, ltr }) => (
              <li key={title}>
                <a href={href} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
                  className="group flex min-h-[72px] items-center gap-4 py-4 transition hover:bg-ink-50">
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${INK_TILE[ink]}`}><Icon size={22} aria-hidden="true" /></span>
                  <span>
                    <span className="block font-display text-lg font-bold text-ink-900">{title}</span>
                    <span className="block text-sm text-ink-600 group-hover:text-brand-700">{ltr ? <bdi dir="ltr">{value}</bdi> : value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex items-start gap-3 text-ink-700">
            <Clock size={20} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
            <span><span className="block font-bold text-ink-900">ساعات العمل</span>من الأحد للخميس، من 9 صباحاً إلى 6 مساءً</span>
          </p>
        </div>

        <Pinned magnet="blue" className="p-6 sm:p-8 lg:col-span-7">
          <ContactForm />
        </Pinned>
      </section>
    </MarketingPage>
  )
}
