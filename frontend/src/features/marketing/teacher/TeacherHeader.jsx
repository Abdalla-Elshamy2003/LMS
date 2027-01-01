import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { Avatar } from '../../../components/ui'
import { academicYear } from '../../../lib/schoolYears'

/** The teacher's name and photo (or initials), as used in the header and the footer. */
export function TeacherBrand({ profile, to }) {
  return (
    <Link to={to} className="flex min-w-0 items-center gap-3">
      <Avatar name={profile.name} src={profile.photoUrl} size={44} className="object-top" />
      <span className="min-w-0">
        <span className="block truncate font-display text-xl font-extrabold leading-tight text-ink-900">{profile.name}</span>
        {profile.tagline && <span className="block truncate text-xs text-ink-600">{profile.tagline}</span>}
      </span>
    </Link>
  )
}

/** The page's own navigation: section links, and the student's way in. `action` is the entry button or link. */
export default function TeacherHeader({ profile, home, links, action }) {
  const [menu, setMenu] = useState(false)
  const close = () => setMenu(false)
  return (
    <>
      <p className="ink-field-navy px-4 py-2.5 text-center text-xs font-medium sm:text-sm">
        خطوة جديدة، فهم أعمق، وثقة أكبر. يلا نبدأ! <span className="mx-1.5 text-sun-400" aria-hidden="true">·</span> <span className="whitespace-nowrap">العام الدراسي {academicYear()}</span>
      </p>
      <header className="relative border-b border-ink-200 bg-white">
        <div className="mx-auto flex min-h-[76px] max-w-6xl items-center gap-4 px-5">
          <TeacherBrand profile={profile} to={home} />
          <nav aria-label="القائمة الرئيسية" className="ms-auto hidden items-center gap-6 text-sm font-semibold text-ink-700 lg:flex">
            {links.map(([href, label]) => <a key={href} href={href} className="py-2 hover:text-brand-700">{label}</a>)}
          </nav>
          <div className="ms-auto flex items-center gap-2 lg:ms-0">
            {action}
            <button type="button" className="grid h-11 w-11 place-items-center rounded-full text-ink-900 hover:bg-ink-100 lg:hidden"
              aria-label={menu ? 'إغلاق القائمة' : 'فتح القائمة'} aria-expanded={menu} aria-controls="teacher-menu" onClick={() => setMenu(!menu)}>
              {menu ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </button>
          </div>
        </div>
        {menu && (
          <nav id="teacher-menu" aria-label="القائمة الرئيسية" className="absolute inset-x-0 top-full z-30 border-b border-ink-200 bg-white px-5 py-3 lg:hidden">
            {links.map(([href, label]) => <a key={href} href={href} onClick={close} className="flex min-h-[44px] items-center font-semibold text-ink-900">{label}</a>)}
          </nav>
        )}
      </header>
    </>
  )
}
