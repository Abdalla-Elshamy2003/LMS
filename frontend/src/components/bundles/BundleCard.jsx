import { Link } from 'react-router-dom'
import { ArrowUpLeft, Plus } from 'lucide-react'
import { glyphFor, tintStyle } from './bundleArt'
import { fmtMoney } from '../../lib/format'
import './bundles.css'

/** How much smaller each photo is than the middle one, so the row rises to a peak in the centre. */
const scaleAt = (i, n) => 1 - 0.1 * Math.abs(i - (n - 1) / 2)

/** One teacher's pinned photo, or their subject's symbol when there is no photo. */
export function TeacherPhoto({ member, alt }) {
  return (
    <span className="bx-arch">
      <span className="bx-arch-photo">
        {member.photoUrl
          ? <img src={member.photoUrl} alt={alt ?? (member.name ? `${member.name} — ${member.subject}` : `مدرس ${member.subject}`)} loading="lazy" decoding="async" />
          : <span className="bx-arch-fallback" dir="ltr" aria-hidden="true">{glyphFor(member.subject)}</span>}
      </span>
    </span>
  )
}

/**
 * The package's teachers as photos pinned side by side. `onPick` makes each one a button
 * (the package page uses it to jump to that teacher's section).
 */
export function BundleStage({ members, base = 'clamp(58px, 15vw, 148px)', showNames = false, onPick }) {
  const n = members.length
  return (
    <div className="bx-stage" style={{ '--base': base }}>
      {members.map((m, i) => {
        const Tag = onPick ? 'button' : 'div'
        return (
          <div key={m.id ?? i} className="bx-slot" style={{ ...tintStyle(i), '--s': scaleAt(i, n), '--z': 10 - Math.round(Math.abs(i - (n - 1) / 2)) }}>
            <Tag {...(onPick ? { type: 'button', onClick: () => onPick(i), 'aria-label': `انتقل إلى ${m.name || m.subject}` } : {})} className="block w-full text-center">
              <TeacherPhoto member={m} />
              <span className="bx-label"><i aria-hidden="true" />{m.subject}{showNames && m.name && !m.name.includes(m.subject) && <small>{m.name}</small>}</span>
            </Tag>
          </div>
        )
      })}
    </div>
  )
}

/** The home-page card for one package: the teachers' photos on an inked field, and the way in to the package page. */
export function BundleCard({ bundle, className = '' }) {
  const members = bundle.members || []
  const priced = Number(bundle.price) > 0
  return (
    <Link to={`/packages/${bundle.slug}`} className={`bx-card group flex min-h-[30rem] flex-col p-6 sm:p-9 ${className}`}
      aria-label={`افتح ${bundle.name}`}>
      <span className="bx-grid" aria-hidden="true" />
      <p className="text-sm font-semibold text-brand-100">باقة مدرسين · {members.length.toLocaleString('ar-EG')} مدرسين</p>

      <div className="flex flex-1 items-end justify-center pb-2 pt-8">
        <BundleStage members={members} />
      </div>

      <div className="mt-8 flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <h3 className="text-2xl font-extrabold leading-tight sm:text-3xl">{bundle.name}</h3>
          {bundle.tagline && <p className="mt-2 text-sm text-brand-100">{bundle.tagline}</p>}
          {priced && (
            <p className="mt-3 flex flex-wrap items-baseline gap-2">
              <span className="rounded-full bg-sun-400 px-3.5 py-1 text-base font-bold text-ink-950">الباقة كلها بـ {fmtMoney(bundle.price)}</span>
              {Number(bundle.coursesValue) > Number(bundle.price) && <del className="text-sm text-brand-100">{fmtMoney(bundle.coursesValue)}</del>}
            </p>
          )}
        </div>
        <span className="bx-cta inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white/15 px-5 text-sm font-semibold text-white">
          افتح الباقة <ArrowUpLeft size={17} aria-hidden="true" />
        </span>
      </div>
    </Link>
  )
}

/** A reserved slot next to the real packages: the next group of teachers goes here. */
export function EmptyBundleCard({ className = '' }) {
  return (
    <div className={`bx-empty flex min-h-[14rem] flex-col items-center justify-center gap-5 p-6 text-center ${className}`}>
      <div className="flex w-36 items-end justify-center gap-2" aria-hidden="true">
        <span className="bx-ghost w-10" /><span className="bx-ghost grid w-12 place-items-center text-ink-400"><Plus size={18} /></span><span className="bx-ghost w-10" />
      </div>
      <div>
        <p className="font-display text-lg font-bold text-ink-900">باقة جديدة.. قريباً</p>
        <p className="mt-1 text-sm text-ink-600">مكان محجوز لمجموعة المدرسين الجاية</p>
      </div>
      <Link to="/contact" className="btn-soft btn-sm">كوّن باقة مع زمايلك</Link>
    </div>
  )
}
