import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink, Eye, EyeOff, UserRound } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { PendingButton } from '../_shared'
import VisibilityTag from '../control/VisibilityTag'
import { TEACHERS_LIST } from './studio.model'

/** Who this page is about, whether they show on the site, and the way back to the list. */
export default function StudioHeader({ creating, detail, name, published, savedCourses, onToggle, toggling }) {
  const photo = !creating && detail.photoUrl
  return (
    <header className="space-y-3">
      <Link to={TEACHERS_LIST} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-brand-700">
        <ArrowRight size={16} aria-hidden="true" />كل المدرسين
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-ink-100 text-ink-400">
            {photo ? <img src={photo} alt="" className="h-full w-full object-cover object-top" /> : <UserRound size={28} />}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="page-title">{creating ? (name.trim() || 'مدرس جديد') : detail.name}</h2>
              <VisibilityTag visible={published} long />
            </div>
            <p className="mt-1 text-sm text-ink-600">
              {creating
                ? 'املا بيانات المدرس وكورساته، واضغط «إضافة المدرس» مرة واحدة.'
                : `${detail.subject} · ${fmtNum(detail.students)} طالب · ${fmtNum(savedCourses)} كورس`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <PendingButton type="button" pending={toggling} icon={published ? EyeOff : Eye} onClick={onToggle} className="btn-ghost">
            {published ? 'إخفاء من الموقع' : 'إظهار في الموقع'}
          </PendingButton>
          {!creating && detail.published && (
            <a href={`/t/${detail.slug}`} target="_blank" rel="noreferrer" className="btn-ghost">
              <ExternalLink size={16} aria-hidden="true" />صفحته<span className="sr-only"> (تفتح في تبويب جديد)</span>
            </a>
          )}
        </div>
      </div>
    </header>
  )
}
