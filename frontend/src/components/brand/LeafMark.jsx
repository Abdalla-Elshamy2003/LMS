import { palette } from '../../theme/tokens'

const INKS = {
  brand: palette.brand[600], mint: palette.mint[500], grape: palette.grape[500], sun: palette.sun[500],
  ink: palette.ink[900], white: '#fff',
}

/**
 * The droos "D" drawn as a line with its three curved pages inside, a light SVG version of the logo mark.
 * Cards and headers carry it in a corner so every surface holds a piece of the brand. Decorative: aria-hidden.
 */
export default function LeafMark({ ink = 'brand', size = 64, className = '', style }) {
  const color = INKS[ink] || ink
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false"
      className={`pointer-events-none shrink-0 ${className}`} style={style}>
      <path d="M9 5H29C48 5 59 18 59 32S48 59 29 59H9Z" fill="none" stroke={color} strokeWidth="5" strokeLinejoin="round" />
      <path d="M15 53C17 36 27 22 43 18v7C31 29 22 39 15 53Z" fill={color} />
      <path d="M15 53C20 42 29 34 43 33v6C32 40 23 46 15 53Z" fill={color} opacity=".7" />
      <path d="M15 53C23 48 32 46 42 46l-1 5C32 51 23 52 15 53Z" fill={color} opacity=".45" />
    </svg>
  )
}
