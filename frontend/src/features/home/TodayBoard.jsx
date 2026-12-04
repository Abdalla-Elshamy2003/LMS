import { motion } from 'framer-motion'
import MarkerStroke, { Underlined } from '../../components/board/MarkerStroke'
import Pinned, { GhostCell } from '../../components/board/Pinned'
import { fadeUp, stagger } from '../../components/ui'
import { TODAY_SHEETS, INK } from './content'

/** A hand-drawn checkbox; ticked when the item is done. */
function Box({ ink, done }) {
  if (done) return <MarkerStroke shape="tick" ink={ink} width={4.5} delay={1200} duration={500} className="h-6 w-6" />
  return (
    <svg viewBox="0 0 26 24" fill="none" aria-hidden="true" focusable="false" className={`h-6 w-6 ${INK[ink].text}`}>
      <path d="M5 4l17-1 1 17-19 1z" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** An example day on the board: four pinned sheets and the free slots between them. */
export default function TodayBoard() {
  return (
    <div className="relative lg:pt-16">
      <p className="marker-note mb-5 w-fit -rotate-3 text-3xl lg:absolute lg:start-2 lg:top-0 lg:mb-0" aria-hidden="true">
        <Underlined ink="sun" delay={700}>النهارده</Underlined>
      </p>
      <motion.ul variants={stagger} initial="hidden" animate="show" aria-label="مثال ليوم الطالب على دروس" className="grid grid-cols-2 gap-4 sm:gap-5">
        {TODAY_SHEETS.map((sheet, i) => (
          <motion.li key={i} variants={fadeUp} aria-hidden={sheet.text ? undefined : true}>
            {sheet.text ? (
              <Pinned magnet={sheet.ink} tilt={sheet.tilt} className="pinned-lift flex h-36 flex-col justify-between px-4 pb-4 pt-5 sm:h-[10.25rem] sm:px-5">
                <span className="flex items-start gap-2.5">
                  <span className="mt-1 shrink-0"><Box ink={sheet.ink} done={sheet.done} /></span>
                  <span className="font-display text-[1.0625rem] font-bold leading-snug text-ink-900 sm:text-xl lg:text-[1.0625rem] xl:text-xl">{sheet.text}</span>
                </span>
                <span className={`h-1.5 w-14 -rotate-1 rounded-full ${INK[sheet.ink].bg}`} aria-hidden="true" />
              </Pinned>
            ) : (
              <GhostCell className="h-36 sm:h-[10.25rem]">
                {sheet.free && <span className="marker-note -rotate-3 text-xl font-medium text-ink-500">{sheet.free}</span>}
              </GhostCell>
            )}
          </motion.li>
        ))}
      </motion.ul>
    </div>
  )
}
