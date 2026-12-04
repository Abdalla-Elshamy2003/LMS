import { Link } from 'react-router-dom'
import { ArrowUpLeft, ChevronDown } from 'lucide-react'
import { BundleStage } from '../../../components/bundles/BundleCard'
import { Underlined } from '../../../components/board/MarkerStroke'
import Money from '../../checkout/Money'
import { count } from './bundleModel'

/** The package on the board: its name, what is in it, every teacher's photo pinned side by side, and the way in. */
export default function BundleHero({ bundle, members, totals, price, onPick }) {
  return (
    <section className="px-5 pb-16 pt-28 text-center sm:pt-36">
      <div className="mx-auto max-w-6xl">
        <nav className="flex items-center justify-center gap-2 text-sm text-ink-600" aria-label="مسار الصفحة">
          <Link to="/" className="hover:text-brand-700">الرئيسية</Link><span aria-hidden="true">/</span><Link to="/#packages" className="hover:text-brand-700">باقات المدرسين</Link>
        </nav>
        <h1 className="mx-auto mt-5 max-w-4xl text-4xl font-extrabold leading-tight text-ink-900 sm:text-6xl"><Underlined>{bundle.name}</Underlined></h1>
        {bundle.tagline && <p className="mt-6 text-xl font-semibold text-brand-800">{bundle.tagline}</p>}
        {bundle.description && <p className="mx-auto mt-4 max-w-[62ch] leading-loose text-ink-700">{bundle.description}</p>}

        <div className="mt-12 text-ink-900">
          <BundleStage members={members} base="clamp(60px, 17vw, 190px)" showNames onPick={onPick} />
        </div>

        <p className="mt-10 font-display text-lg font-bold text-ink-900">
          {totals.summary.map(([n, label], i) => <span key={label}>{i > 0 && <span className="mx-2 text-ink-300" aria-hidden="true">·</span>}{count(n)} {label}</span>)}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {price > 0 && (
            <Link to={`/packages/${bundle.slug}/checkout`} className="btn-primary btn-lg">
              <span>اشترك في الباقة كلها بـ <Money value={price} /></span> <ArrowUpLeft size={18} aria-hidden="true" />
            </Link>
          )}
          <button type="button" onClick={() => onPick(0)} className={price > 0 ? 'btn-outline btn-lg' : 'btn-primary btn-lg'}>
            اتعرّف على المدرسين <ChevronDown size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  )
}
