import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import MarkerStroke, { Circled, Underlined } from '../../components/board/MarkerStroke'
import { fadeUp, stagger } from '../../components/ui'
import { fmtNum } from '../../lib/format'
import { HERO, STATS } from './content'
import TodayBoard from './TodayBoard'
import MarkerTray from './MarkerTray'

const MIN_STAT = 10

/** Only the counters worth showing: a figure under ten says nothing yet. With none, the band is not rendered at all. */
function LiveStats({ stats }) {
  const shown = STATS.filter(({ key }) => Number(stats?.[key]) >= MIN_STAT)
  if (!shown.length) return null
  return (
    <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-4 xl:mt-16">
      {shown.map(({ key, label }) => (
        <div key={key} className="flex items-baseline gap-2">
          <dd className="tabular font-display text-4xl font-extrabold leading-none text-ink-900">{fmtNum(stats[key])}</dd>
          <dt className="text-base font-semibold text-ink-600">{label}</dt>
        </div>
      ))}
    </dl>
  )
}

/** Faint traces of an earlier lesson, wiped but not gone. */
function ErasedInk() {
  return (
    <svg viewBox="0 0 1420 880" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"
      className="pointer-events-none absolute inset-0 h-full w-full text-ink-900 opacity-[0.045] blur-[2px]" fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round">
      <path d="M820 720q60-34 120 0t120 0 120 0M930 770h210M620 118h64m-32-30v60M1180 716c40-50 110-40 120 10 8 44-70 62-112 30" />
    </svg>
  )
}

/**
 * The first viewport: the board itself. Headline with its key words circled, the offer in one paragraph,
 * a marker arrow to the primary action, and an example day pinned beside it.
 */
export default function Hero({ stats }) {
  return (
    <section className="board board-edge relative overflow-hidden">
      <ErasedInk />
      <div className="relative mx-auto grid max-w-[82rem] gap-x-10 gap-y-10 px-7 pb-28 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.6fr)] lg:items-center lg:gap-y-14 lg:pb-28 lg:pt-16 xl:px-10">
        <motion.div variants={stagger} initial="hidden" animate="show" className="min-w-0">
          <motion.h1 variants={fadeUp} className="font-display text-[clamp(2.5rem,10.8vw,3.75rem)] font-extrabold leading-[1.3] text-ink-900 lg:text-[clamp(3.75rem,6.2vw,5.5rem)]">
            <span className="lg:whitespace-nowrap">{HERO.lead}</span><br />
            {HERO.joiner} <Circled className="text-brand-600" delay={500}>{HERO.key}</Circled>
          </motion.h1>
          <motion.p variants={fadeUp} className="mt-6 max-w-[34rem] text-lg font-medium leading-[1.75] text-ink-600 sm:text-xl sm:leading-[1.75]">{HERO.paragraph}</motion.p>

          <motion.div variants={fadeUp} className="relative mt-9">
            <div className="flex flex-col gap-x-8 gap-y-3 sm:flex-row sm:items-center xl:gap-x-16">
              <a href={HERO.primary.href} className="btn-primary btn-lg min-h-[60px] px-9 font-display text-xl font-extrabold sm:min-w-[15rem]">{HERO.primary.label}</a>
              <Link to={HERO.secondary.to} className="inline-flex min-h-[44px] items-center justify-center font-display text-lg font-bold text-ink-900 transition-colors hover:text-brand-700">
                <Underlined ink="blue" delay={1100}>{HERO.secondary.label}</Underlined>
              </Link>
            </div>
            {/* Wide screens only: from beside the paragraph, under the second link, up to the primary button. Its box is the stroke's own size. */}
            <div className="pointer-events-none absolute -top-[6.875rem] start-[14.75rem] hidden h-[13.75rem] w-[30rem] xl:block" aria-hidden="true">
              <MarkerStroke shape="pointer" ink="grape" width={3.4} delay={900} duration={900} className="h-full w-full" />
              <span className="marker-note absolute end-[4.25rem] top-1 -rotate-6 text-2xl text-grape-500">من هنا</span>
            </div>
          </motion.div>

          <LiveStats stats={stats} />
        </motion.div>

        <TodayBoard />
      </div>
      <MarkerTray />
    </section>
  )
}
