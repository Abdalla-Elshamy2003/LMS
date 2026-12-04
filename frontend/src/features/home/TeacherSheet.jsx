import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpLeft } from 'lucide-react'
import Pinned from '../../components/board/Pinned'
import { fmtNum, initials } from '../../lib/format'
import { INK, INK_ORDER } from './content'

const TILTS = [-1.2, 0.9, -0.6, 1.3]
const TITLE_PREFIX = /^(أ\.|م\.|مس\.?|مستر)\s*/u

/** The teacher's photo, or their initials on a flat ink when there is none (or it fails to load). */
function Portrait({ teacher, ink }) {
  const [broken, setBroken] = useState(false)
  if (teacher.photoUrl && !broken) {
    return <img src={teacher.photoUrl} alt="" width="320" height="240" loading="lazy" decoding="async" onError={() => setBroken(true)}
      className="h-full w-full object-cover object-top" />
  }
  return <span aria-hidden="true" className={`grid h-full w-full place-items-center font-display text-5xl font-extrabold ${INK[ink].label}`}>{initials((teacher.name || '').replace(TITLE_PREFIX, ''))}</span>
}

/**
 * One teacher as a sheet pinned to the board. The name plate is a fixed layout:
 * subject, name, grades and course count, then one line in the teacher's own words.
 * `wide` lays the photo beside the plate on large screens, for a sheet that has a row to itself.
 */
export default function TeacherSheet({ teacher, index, wide = false }) {
  const ink = INK_ORDER[index % INK_ORDER.length]
  const facts = [...(teacher.grades || []).slice(0, 2), teacher.courseCount > 0 && `${fmtNum(teacher.courseCount)} كورس`].filter(Boolean)
  const [factLine, ownWords] = facts.length ? [facts.join(' · '), teacher.headline || teacher.tagline] : [teacher.tagline, teacher.headline]
  return (
    <Pinned as={Link} to={`/t/${teacher.slug}`} magnet={ink} tilt={TILTS[index % TILTS.length]} className={`group flex h-full flex-col ${wide ? 'lg:flex-row' : ''}`}>
      <span className={`block aspect-[4/3] overflow-hidden rounded-t-[13px] ${wide ? 'lg:aspect-auto lg:min-h-[21rem] lg:w-[46%] lg:shrink-0 lg:rounded-se-none lg:rounded-es-[13px]' : ''} ${INK[ink].soft}`}><Portrait teacher={teacher} ink={ink} /></span>
      <span className={`flex flex-1 flex-col p-5 ${wide ? 'lg:justify-center lg:p-9' : ''}`}>
        <span className={`text-sm font-bold ${INK[ink].label}`}>{teacher.subject || 'مدرس'}</span>
        <h3 className={`mt-1 font-display text-2xl font-extrabold leading-snug text-ink-900 ${wide ? 'lg:text-4xl lg:leading-snug' : ''}`}>{teacher.name}</h3>
        <span className="mt-1.5 min-h-[1.25rem] text-sm font-medium text-ink-600">{factLine}</span>
        <span className="mt-3 line-clamp-1 min-h-[1.75rem] text-[0.9375rem] leading-7 text-ink-600">{ownWords}</span>
        <span className={`mt-auto flex items-center gap-1.5 pt-4 text-sm font-bold text-brand-700 ${wide ? 'lg:mt-4' : ''}`}>
          افتح صفحة المستر
          <ArrowUpLeft size={16} aria-hidden="true" className="transition-transform duration-200 ease-out group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </span>
    </Pinned>
  )
}
