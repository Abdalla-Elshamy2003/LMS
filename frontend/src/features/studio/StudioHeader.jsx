import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink, Eye, EyeOff } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import PageHero from '../../components/shell/PageHero'
import { PendingButton } from '../_shared'
import VisibilityTag from '../control/VisibilityTag'
import { TEACHERS_LIST } from './studio.model'

/** Who this page is about, whether they show on the site, and the way back to the list. */
export default function StudioHeader({ creating, detail, name, published, savedCourses, onToggle, toggling }) {
  return (
    <div>
      <Link to={TEACHERS_LIST} className="mb-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink-600 hover:text-brand-700">
        <ArrowRight size={16} aria-hidden="true" />كل المدرسين
      </Link>
      <PageHero group="people"
        title={creating ? (name.trim() || 'مدرس جديد') : detail.name}
        description={creating
          ? 'املا بيانات المدرس وكورساته، واضغط «إضافة المدرس» مرة واحدة.'
          : `${detail.subject} · ${fmtNum(detail.students)} طالب · ${fmtNum(savedCourses)} كورس`}
        actions={(
          <>
            <PendingButton type="button" pending={toggling} icon={published ? EyeOff : Eye} onClick={onToggle} className="btn-ghost">
              {published ? 'إخفاء من الموقع' : 'إظهار في الموقع'}
            </PendingButton>
            {!creating && detail.published && (
              <a href={`/t/${detail.slug}`} target="_blank" rel="noreferrer" className="btn-ghost">
                <ExternalLink size={16} aria-hidden="true" />صفحته<span className="sr-only"> (تفتح في تبويب جديد)</span>
              </a>
            )}
          </>
        )}>
        <VisibilityTag visible={published} long />
      </PageHero>
    </div>
  )
}
