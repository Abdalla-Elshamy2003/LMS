import { INK, INK_ORDER } from './content'

const LEAN = ['-rotate-1', 'rotate-0', 'rotate-1', '-rotate-2']
const CAP = { blue: 'bg-brand-800', mint: 'bg-mint-600', grape: 'bg-grape-700', sun: 'bg-sun-600' }

/** The tray that closes the board, with the four logo markers resting on it: flat ink bodies, darker caps. */
export default function MarkerTray() {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[11px] flex justify-center lg:justify-start lg:ps-[9%]" aria-hidden="true">
      <div className="w-[min(36rem,82%)]">
        <div className="flex items-end justify-around px-6 sm:px-10">
          {INK_ORDER.map((ink, i) => (
            <span key={ink} className={`flex h-3.5 w-[19%] max-w-[7.5rem] overflow-hidden rounded-s-md rounded-e-sm ${LEAN[i]}`}>
              <span className={`w-[30%] ${CAP[ink]}`} />
              <span className={`flex-1 ${INK[ink].bg}`} />
            </span>
          ))}
        </div>
        <div className="board-tray" />
      </div>
    </div>
  )
}
