import { palette } from '../../theme/tokens'

const MAGNETS = { blue: palette.brand[600], mint: palette.mint[400], grape: palette.grape[500], sun: palette.sun[400] }

/**
 * A sheet pinned to the board by a magnet. `as` picks the element (div, Link, button, li…);
 * interactive ones straighten and lift on hover and focus. `flat` lays it flat for app screens (no shadow, no tilt).
 */
export default function Pinned({ as: Tag = 'div', magnet = 'blue', tilt = 0, flat = false, className = '', style, children, ...rest }) {
  return (
    <Tag className={`pinned ${flat ? 'pinned-flat' : ''} ${className}`} style={{ '--magnet': MAGNETS[magnet] || magnet, '--tilt': `${tilt}deg`, ...style }} {...rest}>
      {children}
    </Tag>
  )
}

/** A free slot on the board: drawn, never left blank. */
export function GhostCell({ children, className = '' }) {
  return <div className={`ghost-cell grid place-items-center p-4 text-center text-sm ${className}`}>{children}</div>
}
