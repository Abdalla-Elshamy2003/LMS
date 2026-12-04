import { motion } from 'framer-motion'
import { Underlined } from '../board/MarkerStroke'
import { fadeUp, stagger } from '../ui'

/**
 * The opening board of every inner public page (features, about, contact…): a smaller sheet of the home
 * page's whiteboard. `highlight` is the part of the heading the marker underlines; `badge` is a short
 * handwritten note in the corner (never a label above the heading); `children` sit under the subtitle.
 */
export default function PageHero({ badge, title, highlight, subtitle, children }) {
  return (
    <section className="board board-edge relative overflow-hidden">
      <motion.div variants={stagger} initial="hidden" animate="show" className="relative mx-auto max-w-[82rem] px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 xl:px-10">
        <motion.h1 variants={fadeUp} className="max-w-4xl font-display text-[2.5rem] font-extrabold leading-[1.3] text-ink-900 sm:text-6xl sm:leading-[1.3]">
          {title}{highlight && <>{' '}<Underlined ink="mint" className="text-brand-600">{highlight}</Underlined></>}
        </motion.h1>
        {subtitle && <motion.p variants={fadeUp} className="mt-6 max-w-2xl text-lg leading-9 text-ink-600 sm:text-xl sm:leading-9">{subtitle}</motion.p>}
        {badge && <motion.p variants={fadeUp} className="marker-note mt-6 w-fit -rotate-2 text-xl text-grape-600">{badge}</motion.p>}
        {children && <motion.div variants={fadeUp} className="mt-8">{children}</motion.div>}
      </motion.div>
      <div className="board-tray mx-auto mb-[11px] w-[min(26rem,70%)]" aria-hidden="true" />
    </section>
  )
}
