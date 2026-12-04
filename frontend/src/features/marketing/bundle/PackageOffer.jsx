import { Link } from 'react-router-dom'
import { ArrowUpLeft } from 'lucide-react'
import { Avatar, Tag } from '../../../components/ui'
import CheckList from '../CheckList'
import Money from '../../checkout/Money'
import { count } from './bundleModel'

const INCLUDED = ['كل كورسات المدرسين بتتفتح مرة واحدة', '«باقتي»: كل الفيديوهات في مكان واحد', 'كل مدرس ليه حضوره وامتحاناته', 'كود واحد بعد تأكيد الدفع']

/** The whole package at one price, next to what its courses cost one by one. */
export default function PackageOffer({ bundle, members, price, value, courseCount }) {
  const saving = value > price ? Math.round((1 - price / value) * 100) : 0
  return (
    <section id="subscribe" className="ink-field scroll-mt-32 px-5 py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-12 lg:items-center lg:gap-16">
        <div className="lg:col-span-7">
          <h2 className="text-3xl font-extrabold leading-tight sm:text-5xl">الباقة كلها بسعر واحد</h2>
          <p className="mt-4 text-xl font-semibold text-brand-100">{count(members.length)} مدرسين{courseCount > 0 && ` · ${count(courseCount)} كورس`} في حساب واحد وداشبورد واحدة</p>
          <ul className="mt-6 flex -space-x-3 rtl:space-x-reverse" aria-label="مدرسين الباقة">
            {members.map((m, i) => <li key={m.id ?? i}><Avatar name={m.name || m.subject} src={m.photoUrl} size={52} color="bg-brand-600" className="object-top ring-2 ring-white" /></li>)}
          </ul>
        </div>
        <div className="rounded-3xl bg-white p-6 text-ink-900 shadow-float sm:p-8 lg:col-span-5">
          <p className="text-sm font-semibold text-ink-600">سعر الباقة</p>
          <p className="mt-1"><Money value={price} className="font-display text-5xl font-extrabold text-ink-900" /></p>
          {value > price && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-600">
              <span>بدل <del><Money value={value} /></del> لو اشتركت في كل كورس لوحده</span>
              {saving > 0 && <Tag tone="success">وفّر {count(saving)}٪</Tag>}
            </p>
          )}
          <CheckList items={INCLUDED} className="mt-5" />
          <Link to={`/packages/${bundle.slug}/checkout`} className="btn-primary btn-lg mt-6 w-full">اشترك في الباقة <ArrowUpLeft size={18} aria-hidden="true" /></Link>
          <p className="mt-3 text-center text-xs text-ink-600">عايز مدرس واحد بس؟ اشترك في كورساته من صفحته.</p>
        </div>
      </div>
    </section>
  )
}
