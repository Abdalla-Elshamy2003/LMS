import { Link } from 'react-router-dom'
import { Avatar } from '../../../components/ui'
import { tintStyle } from '../../../components/bundles/bundleArt'
import Money from '../../checkout/Money'

/** Sticky strip of the package's teachers: jumps to a teacher's section and marks the one on screen. */
export default function BundleRail({ bundle, members, active, price, onPick }) {
  return (
    <nav aria-label="مدرسين الباقة" className="sticky top-[64px] z-30 border-y border-ink-200 bg-white">
      <div className="bx-rail mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto px-5 py-2">
        {members.map((m, i) => (
          <button key={m.id ?? i} type="button" onClick={() => onPick(i)} aria-current={active === i} style={tintStyle(i)}
            className="bx-rail-item flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-ink-100 py-1 pe-4 ps-1 text-sm font-semibold text-ink-700 hover:bg-ink-200">
            <Avatar name={m.name || m.subject} src={m.photoUrl} size={36} className="object-top" />
            {m.subject}
          </button>
        ))}
        {price > 0 && (
          <Link to={`/packages/${bundle.slug}/checkout`} className="btn-primary btn-sm ms-auto min-h-[44px] shrink-0">
            <span>اشترك بـ <Money value={price} /></span>
          </Link>
        )}
      </div>
    </nav>
  )
}
