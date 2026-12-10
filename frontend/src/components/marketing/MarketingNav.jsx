import { useEffect, useId, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import BrandLogo from '../Brand'

export const NAV_LINKS = [
  { to: '/features', label: 'المميزات' },
  { to: '/#packages', label: 'باقات المدرسين' },
  { to: '/plans', label: 'الأسعار' },
  { to: '/success-stories', label: 'قصص نجاح' },
  { to: '/blog', label: 'المدونة' },
  { to: '/about', label: 'من نحن' },
  { to: '/contact', label: 'تواصل معنا' },
]

const LOGIN = { to: '/login', label: 'دخول' }
const START = { to: '/register', label: 'ابدأ دلوقتي' }

/**
 * Header of every public page: the logo, the site links, sign-in and the way to start, on a solid white bar
 * that stays at the top. Below `lg` the links fold into a menu. Older callers still pass `solid`; the bar
 * is always solid now, so the prop is ignored.
 */
export default function MarketingNav() {
  const [open, setOpen] = useState(false)
  const { pathname, hash } = useLocation()
  const menuId = useId()

  useEffect(() => { setOpen(false) }, [pathname, hash])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const current = (to) => (pathname + hash === to ? 'page' : undefined)

  return (
    <header className="sticky top-0 z-50 border-b border-ink-200 bg-white">
      <div className="mx-auto flex h-[68px] max-w-[82rem] items-center gap-3 px-5 sm:px-8 xl:px-10">
        <Link to="/" aria-label="دروس — الصفحة الرئيسية" className="shrink-0"><BrandLogo /></Link>

        <nav aria-label="الرئيسية" className="ms-6 hidden items-center gap-5 lg:flex xl:ms-12 xl:gap-9">
          {NAV_LINKS.map((link) => (
            <Link key={link.to} to={link.to} aria-current={current(link.to)}
              className="group relative flex min-h-[44px] items-center whitespace-nowrap font-display text-[1.0625rem] font-bold text-ink-900 transition-colors duration-200 hover:text-brand-700 aria-[current=page]:text-brand-700">
              {link.label}
              <span aria-hidden="true" className="absolute inset-x-0 bottom-1.5 h-[3px] origin-right scale-x-0 rounded-full bg-sun-400 transition-transform duration-200 ease-out group-hover:scale-x-100 group-aria-[current=page]:scale-x-100" />
            </Link>
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-1 sm:gap-3">
          <Link to={LOGIN.to} className="hidden min-h-[44px] items-center whitespace-nowrap px-3 font-display text-[1.0625rem] font-bold text-ink-900 transition-colors hover:text-brand-700 sm:inline-flex">{LOGIN.label}</Link>
          <Link to={START.to} className="btn-outline shrink-0 whitespace-nowrap px-5 font-display text-base font-bold">{START.label}</Link>
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls={menuId} aria-label={open ? 'إغلاق القائمة' : 'فتح القائمة'}
            className="grid h-11 w-11 place-items-center rounded-full text-ink-900 transition-colors hover:bg-ink-100 lg:hidden">
            {open ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav id={menuId} aria-label="القائمة" hidden={!open} className="absolute inset-x-0 top-full max-h-[calc(100dvh-68px)] overflow-y-auto border-b border-ink-200 bg-white lg:hidden">
        <ul className="mx-auto max-w-[82rem] px-5 py-3 sm:px-8">
          {[...NAV_LINKS, LOGIN].map((link) => (
            <li key={link.to} className="border-b border-ink-100 last:border-0">
              <Link to={link.to} aria-current={current(link.to)} onClick={() => setOpen(false)}
                className="flex min-h-[52px] items-center font-display text-lg font-bold text-ink-900 hover:text-brand-700 aria-[current=page]:text-brand-700">{link.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
