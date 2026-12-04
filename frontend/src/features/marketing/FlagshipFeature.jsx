import Pinned from '../../components/board/Pinned'
import CheckList from './CheckList'
import { INK_CHECK, INK_TILE } from './inks'

/** One headline capability: the claim written on the board, its proof points on a sheet pinned beside it. */
export default function FlagshipFeature({ feature, flip = false }) {
  const { icon: Icon, ink, title, desc, points } = feature
  return (
    <article className="grid items-center gap-8 lg:grid-cols-12 lg:gap-14">
      <div className={`lg:col-span-7 ${flip ? 'lg:order-2' : ''}`}>
        <h2 className="flex items-start gap-3.5 text-2xl font-extrabold leading-snug text-ink-900 sm:text-[2rem]">
          <span className={`mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-full sm:mt-1 ${INK_TILE[ink]}`}><Icon size={22} aria-hidden="true" /></span>
          {title}
        </h2>
        <p className="mt-4 max-w-[60ch] text-base leading-loose text-ink-600">{desc}</p>
      </div>
      <Pinned magnet={ink} tilt={flip ? 1.4 : -1.4} className="pinned-lift p-6 sm:p-7 lg:col-span-5">
        <CheckList items={points} tone={INK_CHECK[ink]} />
      </Pinned>
    </article>
  )
}
