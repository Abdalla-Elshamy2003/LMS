import { Link } from 'react-router-dom'
import BrandLogo, { LatinWordmark } from '../Brand'

import { CONTACT_EMAIL as EMAIL } from '../../features/marketing/contactChannels'

const COLUMNS = [
  { title: 'المنصة', links: [
    { to: '/features', label: 'المميزات' },
    { to: '/#teachers', label: 'المدرسين' },
    { to: '/#packages', label: 'باقات المدرسين' },
    { to: '/plans', label: 'الأسعار' },
    { to: '/success-stories', label: 'لمين دروس؟' },
  ] },
  { title: 'دروس', links: [
    { to: '/about', label: 'من نحن' },
    { to: '/blog', label: 'المدونة' },
    { to: '/contact', label: 'تواصل معنا' },
  ] },
  { title: 'الشروط', links: [
    { to: '/terms', label: 'الشروط والأحكام' },
    { to: '/privacy', label: 'سياسة الخصوصية' },
    { to: '/refund', label: 'سياسة الاسترداد' },
  ] },
]

/** Footer of every public page: where everything is, the legal pages, and the Latin wordmark as a signature. */
export default function MarketingFooter() {
  return (
    <footer className="border-t border-ink-200 bg-white">
      <div className="mx-auto grid max-w-[82rem] grid-cols-2 gap-x-10 gap-y-12 px-5 py-16 sm:grid-cols-3 sm:px-8 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))] xl:px-10">
        <div className="col-span-2 sm:col-span-3 lg:col-span-1">
          <Link to="/" aria-label="دروس — الصفحة الرئيسية" className="inline-flex"><BrandLogo /></Link>
          <p className="mt-4 max-w-sm text-[0.9375rem] leading-8 text-ink-600">
            منصة إدارة التعليم المتكاملة للمراكز والأكاديميات والمدارس، من التسجيل للتخرج في مكان واحد.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link to="/plans" className="btn-primary">أسعار المدرسين والسناتر</Link>
            <Link to="/register" className="btn-ghost">حساب طالب جديد</Link>
            <a href={`mailto:${EMAIL}`} className="inline-flex min-h-[44px] items-center font-semibold text-ink-900 underline decoration-ink-300 decoration-2 hover:text-brand-700 hover:decoration-brand-600"><bdi dir="ltr">{EMAIL}</bdi></a>
          </div>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="font-display text-lg font-extrabold text-ink-900">{column.title}</p>
            <ul className="mt-2">
              {column.links.map((link) => (
                <li key={link.to}><Link to={link.to} className="flex min-h-[40px] items-center text-[0.9375rem] font-medium text-ink-600 transition-colors hover:text-brand-700">{link.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-ink-200">
        <div className="mx-auto flex max-w-[82rem] flex-wrap items-center justify-between gap-4 px-5 py-6 text-sm text-ink-500 sm:px-8 xl:px-10">
          <span>© <bdi>{new Date().getFullYear()}</bdi> دروس · نظام إدارة التعليم المتكامل</span>
          <LatinWordmark className="h-8" />
        </div>
      </div>
    </footer>
  )
}
