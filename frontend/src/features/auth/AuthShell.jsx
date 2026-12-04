import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import BrandLogo from '../../components/Brand'
import Pinned from '../../components/board/Pinned'
import { fadeUp, stagger } from '../../components/ui'
import { SITE } from '../../lib/seo'
import { ILLUSTRATIONS } from '../../lib/illustrations'
import { SIGN_IN_ASIDE } from './authContent'

const HOME = { to: '/', label: 'الرئيسية' }

/**
 * The frame of every account screen (sign in, sign up, forgot and reset password): the form on the white board,
 * and on desktop the inked side of the board with the logo and what is inside the product.
 * Change `focusKey` when the screen moves to another step, so the new heading is announced.
 */
export default function AuthShell({ title, lead, back = HOME, aside = SIGN_IN_ASIDE, top, focusKey, children, footer }) {
  const heading = useRef(null)
  const shownKey = useRef(focusKey)
  useEffect(() => {
    if (focusKey !== shownKey.current) heading.current?.focus()
    shownKey.current = focusKey
  }, [focusKey])

  return (
    <div dir="rtl" className="min-h-screen overflow-x-clip bg-white lg:grid lg:grid-cols-2">
      <main className="board flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:py-8">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-4 lg:justify-end">
          <Link to="/" aria-label="دروس — الرئيسية" className="lg:hidden"><BrandLogo size="sm" /></Link>
          <Link to={back.to} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-ink-600 transition hover:text-ink-900">
            {back.label} <ArrowLeft size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          {top}
          <h1 ref={heading} tabIndex={-1} className="font-display text-3xl font-extrabold leading-tight text-ink-900 outline-none">{title}</h1>
          {lead && <p className="mt-2 text-sm leading-7 text-ink-600">{lead}</p>}
          {children}
          {footer}
        </div>
      </main>
      <AuthAside {...aside} />
    </div>
  )
}

const SHEET_INKS = {
  blue: 'text-brand-600', mint: 'text-mint-600', grape: 'text-grape-600', sun: 'text-sun-600',
}
// Pinned by hand: no two sheets hang at the same angle or the same height.
const SHEET_SPOTS = [{ tilt: -2, drop: '' }, { tilt: 1.5, drop: 'mt-4' }, { tilt: -1, drop: 'mt-1' }]
const DESKTOP = '(min-width: 1024px)'

/** The inked side of the board. Phones never show it, so there the picture is left for the browser to skip. */
function AuthAside({ line, sheets }) {
  const [desktop] = useState(() => window.matchMedia?.(DESKTOP).matches ?? true)
  return (
    <aside aria-label="عن دروس" className="ink-field hidden lg:sticky lg:top-0 lg:order-first lg:flex lg:h-screen lg:flex-col lg:overflow-hidden">
      <div className="relative z-10 px-12 pt-12 xl:px-14 xl:pt-14">
        <Link to="/" aria-label="دروس — الرئيسية" className="inline-flex"><BrandLogo size="lg" onDark tagline={SITE.tagline} /></Link>
        <p className="mt-10 max-w-lg font-display text-4xl font-extrabold leading-[1.45]">{line}</p>
        <motion.ul variants={stagger} initial="hidden" animate="show" className="mt-9 grid grid-cols-3 items-start gap-3 xl:gap-4">
          {sheets.map(({ icon: Icon, ink, title, text }, i) => {
            const spot = SHEET_SPOTS[i % SHEET_SPOTS.length]
            return (
              <Pinned key={title} as={motion.li} variants={fadeUp} magnet={ink} tilt={spot.tilt} className={`p-3.5 pt-5 ${spot.drop}`}>
                <span className="flex items-start gap-2 font-display text-sm font-bold leading-snug text-ink-900 xl:text-base">
                  <Icon size={18} aria-hidden="true" className={`mt-0.5 shrink-0 ${SHEET_INKS[ink] || SHEET_INKS.blue}`} />
                  {title}
                </span>
                <span className="mt-1.5 hidden text-xs leading-5 text-ink-600 xl:block">{text}</span>
              </Pinned>
            )
          })}
        </motion.ul>
      </div>
      <div className="relative -mt-8 min-h-0 flex-1">
        <img src={ILLUSTRATIONS.authSide} alt="" width="1080" height="1440" loading={desktop ? 'eager' : 'lazy'} decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-bottom [mask-image:linear-gradient(to_bottom,transparent,black_24%)]" />
      </div>
    </aside>
  )
}
